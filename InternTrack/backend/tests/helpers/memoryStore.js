function matchesFilter(doc, filter = {}) {
    return Object.entries(filter).every(function([key, expected]) {
        return String(doc[key]) === String(expected);
    });
}

function wrapQueryResult(items, isArray) {
    let working = isArray ? [...items] : items;

    const query = {
        sort(sortSpec) {
            if (Array.isArray(working) && sortSpec?.createdAt) {
                const dir = sortSpec.createdAt;
                working = [...working].sort(function(a, b) {
                    return (
                        (new Date(a.createdAt) - new Date(b.createdAt)) * dir
                    );
                });
            }
            return query;
        },
        select() {
            return query;
        },
        then(resolve, reject) {
            return Promise.resolve(working).then(resolve, reject);
        }
    };

    return query;
}

/**
 * Create an in-memory collection store backed by a real Mongoose model
 * so schema defaults and validators execute identically without an external DB.
 */
function createInMemoryModel(RealModel) {
    const records = new Map();

    function wrapRecord(plainDoc) {
        const record = {
            ...plainDoc,
            toObject() {
                return { ...record };
            },
            async save() {
                const candidate = new RealModel(record);
                await candidate.validate();
                const validated = candidate.toObject();
                validated.createdAt = record.createdAt;
                validated.updatedAt = new Date();
                records.set(String(validated._id), validated);
                Object.assign(record, validated);
                return record;
            }
        };

        return record;
    }

    return {
        async create(data) {
            const doc = new RealModel(data);
            await doc.validate();

            const plain = doc.toObject();
            const now = new Date();
            plain.createdAt = plain.createdAt || now;
            plain.updatedAt = plain.updatedAt || now;

            records.set(String(plain._id), plain);
            return wrapRecord(plain);
        },

        find(filter = {}) {
            const matched = [...records.values()]
                .filter(doc => matchesFilter(doc, filter))
                .map(wrapRecord);

            return wrapQueryResult(matched, true);
        },

        findOne(filter = {}) {
            const found = [...records.values()].find(doc =>
                matchesFilter(doc, filter)
            );
            return wrapQueryResult(found ? wrapRecord(found) : null, false);
        },

        async findById(id) {
            const found = records.get(String(id));
            return found ? wrapRecord(found) : null;
        },

        async findByIdAndDelete(id) {
            const found = records.get(String(id));
            if (!found) return null;
            records.delete(String(id));
            return wrapRecord(found);
        }
    };
}

module.exports = {
    createInMemoryModel
};
