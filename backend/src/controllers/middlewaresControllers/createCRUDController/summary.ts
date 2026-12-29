import type { Request, Response } from 'express';

const summary = async (Model: any, req: Request, res: Response) => {
  const filter = typeof req.query.filter === 'string' ? req.query.filter : '';
  const equal = req.query.equal;
  const filterQuery: Record<string, unknown> = { removed: false };
  if (filter && equal !== undefined && typeof equal !== 'object' && filter !== 'removed' && filter !== 'isPrivate') {
    filterQuery[filter] = equal;
  }

  const [countFilter, countAllDocs] = await Promise.all([
    Model.countDocuments(filterQuery).exec(),
    Model.countDocuments({ removed: false }).exec(),
  ]);

  if (countAllDocs > 0) {
    return res.status(200).json({
      success: true,
      result: { countFilter, countAllDocs },
      message: 'Successfully count all documents',
    });
  } else {
    return res.status(203).json({
      success: false,
      result: [],
      message: 'Collection is Empty',
    });
  }
};

module.exports = summary;

export {};
