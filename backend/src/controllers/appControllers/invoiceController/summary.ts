const mongoose = require('mongoose');
const moment = require('moment');

const Model = mongoose.model('Invoice');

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

  const statuses = ['draft', 'pending', 'overdue', 'paid', 'unpaid', 'partially'];
  const activeStatusMatch = { $nin: ['draft', 'cancelled', 'refunded'] };
  const netTotalExpr = { $max: [0, { $subtract: ['$total', { $ifNull: ['$discount', 0] }] }] };
  const balanceDueExpr = {
    $max: [
      0,
      {
        $subtract: [
          { $subtract: ['$total', { $ifNull: ['$discount', 0] }] },
          { $ifNull: ['$credit', 0] },
        ],
      },
    ],
  };

  const [response, unpaid] = await Promise.all([
    Model.aggregate([
      {
        $match: {
          removed: false,
          ...dateFilter,
        },
      },
      {
        $facet: {
          totalInvoice: [
            { $match: { status: activeStatusMatch } },
            {
              $group: {
                _id: null,
                total: { $sum: netTotalExpr },
                count: { $sum: 1 },
              },
            },
            { $project: { _id: 0, total: 1, count: 1 } },
          ],
          allInvoiceCount: [{ $count: 'count' }],
          statusCounts: [
            { $group: { _id: '$status', count: { $sum: 1 } } },
            { $project: { _id: 0, status: '$_id', count: 1 } },
          ],
          paymentStatusCounts: [
            { $match: { status: activeStatusMatch } },
            { $group: { _id: '$paymentStatus', count: { $sum: 1 } } },
            { $project: { _id: 0, status: '$_id', count: 1 } },
          ],
          overdueCounts: [
            {
              $match: {
                status: activeStatusMatch,
                paymentStatus: { $in: ['unpaid', 'partially'] },
                expiredDate: { $lt: new Date() },
              },
            },
            { $group: { _id: null, count: { $sum: 1 } } },
            { $project: { _id: 0, status: { $literal: 'overdue' }, count: 1 } },
          ],
        },
      },
    ]),
    Model.aggregate([
      {
        $match: {
          removed: false,
          status: activeStatusMatch,
          paymentStatus: { $in: ['unpaid', 'partially'] },
          ...dateFilter,
        },
      },
      {
        $group: {
          _id: null,
          total_amount: { $sum: balanceDueExpr },
        },
      },
      { $project: { _id: 0, total_amount: 1 } },
    ]),
  ]);

  const totalInvoices = response[0]?.totalInvoice?.[0] || { total: 0, count: 0 };
  const totalCount = response[0]?.allInvoiceCount?.[0]?.count || 0;
  const pct = (count: number) => (totalCount > 0 ? Math.round((count / totalCount) * 100) : 0);

  const statusResultMap = (response[0]?.statusCounts || []).map((item: any) => ({
    ...item,
    percentage: pct(item.count || 0),
  }));
  const paymentStatusResultMap = (response[0]?.paymentStatusCounts || []).map((item: any) => ({
    ...item,
    percentage: pct(item.count || 0),
  }));
  const overdueResultMap = (response[0]?.overdueCounts || []).map((item: any) => ({
    status: 'overdue',
    count: item.count || 0,
    percentage: pct(item.count || 0),
  }));

  const result: Array<Record<string, unknown>> = [];
  statuses.forEach((status) => {
    const found = [...paymentStatusResultMap, ...statusResultMap, ...overdueResultMap].find(
      (item) => item.status === status
    );
    if (found) result.push(found);
  });

  const finalResult = {
    total: Math.round(((totalInvoices.total || 0) + Number.EPSILON) * 100) / 100,
    total_undue:
      unpaid.length > 0
        ? Math.round(((unpaid[0].total_amount || 0) + Number.EPSILON) * 100) / 100
        : 0,
    type: type || defaultType,
    performance: result,
  };

  return res.status(200).json({
    success: true,
    result: finalResult,
    message: `Successfully found all invoices for the last ${defaultType}`,
  });
};

module.exports = summary;

export {};
