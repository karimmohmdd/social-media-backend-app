import type {
  ClientSession,
  Model,
  ProjectionType,
  QueryFilter,
  SaveOptions,
  Types,
  UpdateQuery,
  UpdateWithAggregationPipeline,
} from "mongoose";

type FindOptions<Data> = {
  filter?: QueryFilter<Data>;
  projection?: ProjectionType<Data>;
};

type FindAndCountOptions<Data> = FindOptions<Data> & {
  pagination?: { limit: number; page: number } | null;
  populate?: string;
  sort?: Record<string, 1 | -1>;
};

export function isDuplicateKey(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}

export class DBRepository<Data, Virtuals = {}> {
  constructor(protected readonly model: Model<Data, {}, {}, Virtuals>) {}

  async findAndCountAllDoc({
    filter = {},
    projection,
    pagination = { limit: 5, page: 1 },
    populate,
    sort,
  }: FindAndCountOptions<Data> = {}) {
    const query = this.model.find(filter, projection);

    if (populate) query.populate(populate);
    if (sort) query.sort(sort);
    if (pagination) {
      const { limit, page } = pagination;
      query.skip((page - 1) * limit).limit(limit);
    }

    const [data, count] = await Promise.all([
      query.exec(),
      this.model.countDocuments(filter),
    ]);
    return { data, count };
  }

  async findOneDoc({ filter = {}, projection }: FindOptions<Data> = {}) {
    return this.model.findOne(filter, projection);
  }

  async findByIdDoc({
    id,
    projection,
  }: {
    id: string | Types.ObjectId;
    projection?: ProjectionType<Data>;
  }) {
    return this.model.findById(id, projection);
  }

  async createOneDoc({
    insertedData,
    options,
  }: {
    insertedData: Partial<Data>;
    options?: SaveOptions;
  }) {
    const doc = new this.model(insertedData);
    return this.save(doc, options);
  }

  async save(document: InstanceType<typeof this.model>, options?: SaveOptions) {
    await document.save(options);
    return document;
  }

  async findOneAndUpdateDoc({
    filter,
    update,
  }: {
    filter: QueryFilter<Data>;
    update: UpdateQuery<Data> | UpdateWithAggregationPipeline;
  }) {
    const isPipeline = Array.isArray(update);
    return this.model.findOneAndUpdate(filter, update, {
      returnDocument: "after",
      updatePipeline: isPipeline,
      runValidators: !isPipeline,
    });
  }

  async updateDoc({
    filter,
    update,
    session,
  }: {
    filter: QueryFilter<Data>;
    update: UpdateQuery<Data>;
    session?: ClientSession;
  }) {
    return this.model.updateOne(filter, update, {
      session,
      runValidators: true,
    });
  }

  async deleteDoc(filter: QueryFilter<Data>, session?: ClientSession) {
    return this.model.deleteOne(filter, { session });
  }
}
