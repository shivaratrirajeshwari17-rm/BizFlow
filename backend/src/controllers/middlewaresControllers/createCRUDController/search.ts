import type { Request, Response } from 'express';

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const search = async (Model: any, req: Request, res: Response) => {
  const rawQuery = String(req.query.q ?? '').trim();
  const fieldsArray = req.query.fields
    ? String(req.query.fields)
        .split(',')
        .map((f) => f.trim())
        .filter(Boolean)
    : ['name'];

  const filter: Record<string, unknown> = { removed: false };

  if (rawQuery !== '') {
    const regex = new RegExp(escapeRegExp(rawQuery), 'i');
    filter.$or = fieldsArray.map((field) => ({ [field]: { $regex: regex } }));
  }

  const limitParam = Number(req.query.limit);
  const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, 100) : 50;

  const results = await Model.find(filter)
    .sort({ created: -1, _id: -1 })
    .limit(limit)
    .exec();

  if (results.length >= 1) {
    return res.status(200).json({
      success: true,
      result: results,
      message: 'Successfully found all documents',
    });
  }

  return res
    .status(202)
    .json({
      success: false,
      result: [],
      message: 'No document found by this request',
    })
    .end();
};

module.exports = search;

export {};
