const mongoose = require('mongoose');

import type { Request, Response } from 'express';

const summary = async (Model: any, req: Request, res: Response) => {
  const [total, agg] = await Promise.all([
    Model.countDocuments({ removed: false, enabled: true }),
    Model.aggregate([
      { $match: { removed: false, enabled: true } },
      {
        $addFields: {
          availableQuantity: {
            $subtract: ['$stockQuantity', { $ifNull: ['$reservedQuantity', 0] }],
          },
        },
      },
      {
        $group: {
          _id: null,
          totalStockQuantity: { $sum: '$stockQuantity' },
          totalReservedQuantity: { $sum: { $ifNull: ['$reservedQuantity', 0] } },
          totalAvailableQuantity: { $sum: '$availableQuantity' },
          totalStockValue: {
            $sum: {
              $multiply: [{ $max: [0, '$stockQuantity'] }, { $ifNull: ['$costPrice', 0] }],
            },
          },
          trackStockCount: {
            $sum: { $cond: ['$trackStock', 1, 0] },
          },
          outOfStock: {
            $sum: {
              $cond: [
                { $and: ['$trackStock', { $lte: ['$availableQuantity', 0] }] },
                1,
                0,
              ],
            },
          },
          lowStock: {
            $sum: {
              $cond: [
                {
                  $and: [
                    '$trackStock',
                    { $gt: ['$availableQuantity', 0] },
                    { $lte: ['$availableQuantity', { $ifNull: ['$minStock', 0] }] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]),
  ]);

  const aggregates = agg[0] || {};

  return res.status(200).json({
    success: true,
    result: {
      total,
      lowStock: aggregates.lowStock || 0,
      outOfStock: aggregates.outOfStock || 0,
      totalStockQuantity: aggregates.totalStockQuantity || 0,
      totalReservedQuantity: aggregates.totalReservedQuantity || 0,
      totalAvailableQuantity: aggregates.totalAvailableQuantity || 0,
      totalStockValue: Math.round(((aggregates.totalStockValue || 0) + Number.EPSILON) * 100) / 100,
      trackStockCount: aggregates.trackStockCount || 0,
    },
    message: 'Successfully get product summary',
  });
};

module.exports = summary;

export {};
