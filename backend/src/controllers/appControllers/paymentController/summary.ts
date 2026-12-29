const mongoose = require('mongoose');
const moment = require('moment');

const Model = mongoose.model('Payment');

import type { Request, Response } from 'express';

const summary = async (req: Request, res: Response) => {
  let defaultType = 'month';
  const type = req.query.type as string | undefined;

  if (type) {
    if (['week', 'month', 'year'].includes(type)) {
      defaultType = type;
    } else {
      return res.status(400).json({
        success: false,
        result: null,
        message: 'Invalid type',
      });
    }
  }

  const currentDate = moment();
  const startDate = currentDate.clone().startOf(defaultType);
  const endDate = currentDate.clone().endOf(defaultType);
  const dateFilter = type
    ? { date: { $gte: startDate.toDate(), $lte: endDate.toDate() } }
    : {};

  const result = await Model.aggregate([
    {
      $match: {
        removed: false,
        ...dateFilter,
      },
    },
    {
      $group: {
        _id: null,
        count: { $sum: 1 },
        total: { $sum: '$amount' },
      },
    },
    {
      $project: {
        _id: 0,
        count: 1,
        total: 1,
      },
    },
  ]);

  return res.status(200).json({
    success: true,
    result:
      result.length > 0
        ? {
            count: result[0].count || 0,
            total: Math.round(((result[0].total || 0) + Number.EPSILON) * 100) / 100,
          }
        : { count: 0, total: 0 },
    message: `Successfully fetched the summary of payment invoices for the last ${defaultType}`,
  });
};

module.exports = summary;

export {};
