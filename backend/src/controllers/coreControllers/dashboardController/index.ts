const mongoose = require('mongoose');

const InvoiceModel = mongoose.model('Invoice');
const PaymentModel = mongoose.model('Payment');
const ProductModel = mongoose.model('Product');
const ClientModel = mongoose.model('Client');
const SalesOrderModel = mongoose.model('SalesOrder');
const QuoteModel = mongoose.model('Quote');

import type { Request, Response } from 'express';

const ACTIVE_INVOICE_STATUSES = { $nin: ['draft', 'cancelled', 'refunded'] };
const NET_TOTAL_EXPR = { $max: [0, { $subtract: ['$total', { $ifNull: ['$discount', 0] }] }] };
const BALANCE_DUE_EXPR = {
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

const clampInt = (raw: unknown, fallback: number, min: number, max: number) => {
  const parsed = parseInt(String(raw ?? ''), 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
};

const round2 = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

const dashboardController = {
  // Get overview statistics
  getOverview: async (req: Request, res: Response) => {
    try {
      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      const startOfWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const startOfYear = new Date(now.getFullYear(), 0, 1);

      const [
        invoicesThisMonth,
        invoicesLastMonth,
        invoicesThisWeek,
        invoicesThisYear,
        outstanding,
        overdue,
        lowStockAgg,
        outOfStockAgg,
        totalProducts,
        totalCustomers,
        newCustomersThisMonth,
        totalSalesOrders,
        pendingSalesOrders,
        totalQuotes,
        pendingQuotes,
        recentInvoices,
        recentPayments,
      ] = await Promise.all([
        InvoiceModel.aggregate([
          { $match: { removed: false, created: { $gte: startOfMonth }, status: ACTIVE_INVOICE_STATUSES } },
          { $group: { _id: null, total: { $sum: NET_TOTAL_EXPR }, count: { $sum: 1 } } },
        ]),
        InvoiceModel.aggregate([
          { $match: { removed: false, created: { $gte: startOfLastMonth, $lte: endOfLastMonth }, status: ACTIVE_INVOICE_STATUSES } },
          { $group: { _id: null, total: { $sum: NET_TOTAL_EXPR }, count: { $sum: 1 } } },
        ]),
        InvoiceModel.aggregate([
          { $match: { removed: false, created: { $gte: startOfWeek }, status: ACTIVE_INVOICE_STATUSES } },
          { $group: { _id: null, total: { $sum: NET_TOTAL_EXPR }, count: { $sum: 1 } } },
        ]),
        InvoiceModel.aggregate([
          { $match: { removed: false, created: { $gte: startOfYear }, status: ACTIVE_INVOICE_STATUSES } },
          { $group: { _id: null, total: { $sum: NET_TOTAL_EXPR }, count: { $sum: 1 } } },
        ]),
        InvoiceModel.aggregate([
          { $match: { removed: false, status: ACTIVE_INVOICE_STATUSES, paymentStatus: { $in: ['unpaid', 'partially'] } } },
          { $group: { _id: null, total: { $sum: BALANCE_DUE_EXPR }, count: { $sum: 1 } } },
        ]),
        InvoiceModel.aggregate([
          { $match: { removed: false, status: ACTIVE_INVOICE_STATUSES, paymentStatus: { $in: ['unpaid', 'partially'] }, expiredDate: { $lt: now } } },
          { $group: { _id: null, total: { $sum: BALANCE_DUE_EXPR }, count: { $sum: 1 } } },
        ]),
        ProductModel.aggregate([
          { $match: { removed: false, enabled: true, trackStock: true } },
          {
            $addFields: {
              availableQuantity: {
                $subtract: ['$stockQuantity', { $ifNull: ['$reservedQuantity', 0] }],
              },
            },
          },
          {
            $match: {
              $expr: {
                $and: [
                  { $gt: ['$availableQuantity', 0] },
                  { $lte: ['$availableQuantity', { $ifNull: ['$minStock', 0] }] },
                ],
              },
            },
          },
          { $count: 'total' },
        ]),
        ProductModel.aggregate([
          { $match: { removed: false, enabled: true, trackStock: true } },
          {
            $addFields: {
              availableQuantity: {
                $subtract: ['$stockQuantity', { $ifNull: ['$reservedQuantity', 0] }],
              },
            },
          },
          { $match: { $expr: { $lte: ['$availableQuantity', 0] } } },
          { $count: 'total' },
        ]),
        ProductModel.countDocuments({ removed: false, enabled: true }),
        ClientModel.countDocuments({ removed: false }),
        ClientModel.countDocuments({ removed: false, created: { $gte: startOfMonth } }),
        SalesOrderModel.countDocuments({ removed: false }),
        SalesOrderModel.countDocuments({ removed: false, status: { $in: ['draft', 'pending'] } }),
        QuoteModel.countDocuments({ removed: false }),
        QuoteModel.countDocuments({ removed: false, status: { $in: ['draft', 'pending', 'sent'] } }),
        InvoiceModel.find({ removed: false })
          .sort({ created: -1 })
          .limit(5)
          .populate('client', 'name')
          .select('number total discount paymentStatus status created')
          .exec(),
        PaymentModel.find({ removed: false })
          .sort({ created: -1 })
          .limit(5)
          .populate('client', 'name')
          .populate('paymentMode', 'name')
          .select('number amount paymentMode created')
          .exec(),
      ]);

      const currentMonthRevenue = round2(invoicesThisMonth[0]?.total || 0);
      const lastMonthRevenue = round2(invoicesLastMonth[0]?.total || 0);
      const revenueChange =
        lastMonthRevenue > 0
          ? Number((((currentMonthRevenue - lastMonthRevenue) / lastMonthRevenue) * 100).toFixed(1))
          : currentMonthRevenue > 0
          ? 100
          : 0;

      return res.status(200).json({
        success: true,
        result: {
          revenue: {
            thisMonth: currentMonthRevenue,
            lastMonth: lastMonthRevenue,
            thisWeek: round2(invoicesThisWeek[0]?.total || 0),
            thisYear: round2(invoicesThisYear[0]?.total || 0),
            changePercent: revenueChange,
          },
          invoices: {
            thisMonth: invoicesThisMonth[0]?.count || 0,
            thisWeek: invoicesThisWeek[0]?.count || 0,
          },
          outstanding: {
            amount: round2(outstanding[0]?.total || 0),
            count: outstanding[0]?.count || 0,
          },
          overdue: {
            amount: round2(overdue[0]?.total || 0),
            count: overdue[0]?.count || 0,
          },
          products: {
            total: totalProducts,
            lowStock: lowStockAgg[0]?.total || 0,
            outOfStock: outOfStockAgg[0]?.total || 0,
          },
          customers: {
            total: totalCustomers,
            newThisMonth: newCustomersThisMonth,
          },
          salesOrders: {
            total: totalSalesOrders,
            pending: pendingSalesOrders,
          },
          quotes: {
            total: totalQuotes,
            pending: pendingQuotes,
          },
          recentActivity: {
            invoices: recentInvoices,
            payments: recentPayments,
          },
        },
        message: 'Dashboard overview retrieved',
      });
    } catch (error: unknown) {
      const err = error as { message?: string };
      return res.status(500).json({
        success: false,
        result: null,
        message: err?.message || 'Failed to get dashboard overview',
      });
    }
  },

  // Get revenue chart data (last 12 months in a single aggregation)
  getRevenueChart: async (req: Request, res: Response) => {
    try {
      const now = new Date();
      const months = 12;
      const startRange = new Date(now.getFullYear(), now.getMonth() - (months - 1), 1);
      const endRange = new Date(now.getFullYear(), now.getMonth() + 1, 1);

      const rows = await InvoiceModel.aggregate([
        {
          $match: {
            removed: false,
            created: { $gte: startRange, $lt: endRange },
            status: ACTIVE_INVOICE_STATUSES,
          },
        },
        {
          $group: {
            _id: { year: { $year: '$created' }, month: { $month: '$created' } },
            total: { $sum: NET_TOTAL_EXPR },
          },
        },
      ]);

      const totalsByKey = new Map<string, number>();
      for (const row of rows) {
        const key = `${row._id.year}-${row._id.month}`;
        totalsByKey.set(key, round2(row.total || 0));
      }

      const labels: string[] = [];
      const data: number[] = [];
      for (let i = months - 1; i >= 0; i--) {
        const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
        labels.push(date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }));
        const key = `${date.getFullYear()}-${date.getMonth() + 1}`;
        data.push(totalsByKey.get(key) || 0);
      }

      return res.status(200).json({
        success: true,
        result: { labels, data },
        message: 'Revenue chart data retrieved',
      });
    } catch (error: unknown) {
      const err = error as { message?: string };
      return res.status(500).json({
        success: false,
        result: null,
        message: err?.message || 'Failed to get revenue chart',
      });
    }
  },

  // Get top selling products
  getTopProducts: async (req: Request, res: Response) => {
    try {
      const limit = clampInt(req.query.limit, 10, 1, 100);
      const days = clampInt(req.query.days, 30, 1, 3650);
      const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

      const topProducts = await InvoiceModel.aggregate([
        { $match: { removed: false, created: { $gte: startDate }, status: ACTIVE_INVOICE_STATUSES } },
        { $unwind: '$items' },
        { $match: { 'items.product': { $ne: null } } },
        {
          $group: {
            _id: '$items.product',
            name: { $first: '$items.itemName' },
            totalQuantity: { $sum: '$items.quantity' },
            totalRevenue: { $sum: '$items.total' },
            orderCount: { $sum: 1 },
          },
        },
        { $sort: { totalQuantity: -1 } },
        { $limit: limit },
        {
          $lookup: {
            from: 'products',
            let: { productId: '$_id' },
            pipeline: [
              { $match: { $expr: { $and: [{ $eq: ['$_id', '$$productId'] }, { $eq: ['$removed', false] }] } } },
            ],
            as: 'product',
          },
        },
        { $unwind: { path: '$product', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            _id: 1,
            name: { $ifNull: ['$product.name', '$name'] },
            totalQuantity: 1,
            totalRevenue: 1,
            orderCount: 1,
            sku: '$product.sku',
            stockQuantity: '$product.stockQuantity',
            availableQuantity: {
              $cond: [
                { $ifNull: ['$product._id', false] },
                { $subtract: ['$product.stockQuantity', { $ifNull: ['$product.reservedQuantity', 0] }] },
                null,
              ],
            },
          },
        },
      ]);

      return res.status(200).json({
        success: true,
        result: topProducts,
        message: 'Top products retrieved',
      });
    } catch (error: unknown) {
      const err = error as { message?: string };
      return res.status(500).json({
        success: false,
        result: null,
        message: err?.message || 'Failed to get top products',
      });
    }
  },

  // Get low stock alerts
  getLowStockAlerts: async (req: Request, res: Response) => {
    try {
      const lowStock = await ProductModel.aggregate([
        { $match: { removed: false, enabled: true, trackStock: true } },
        {
          $addFields: {
            availableQuantity: {
              $subtract: ['$stockQuantity', { $ifNull: ['$reservedQuantity', 0] }],
            },
          },
        },
        { $match: { $expr: { $lte: ['$availableQuantity', { $ifNull: ['$minStock', 0] }] } } },
        { $sort: { availableQuantity: 1 } },
        {
          $lookup: {
            from: 'productcategories',
            localField: 'category',
            foreignField: '_id',
            as: 'category',
          },
        },
        { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            _id: 1,
            name: 1,
            sku: 1,
            stockQuantity: 1,
            reservedQuantity: 1,
            availableQuantity: 1,
            minStock: 1,
            unit: 1,
            price: 1,
            costPrice: 1,
            category: '$category.name',
          },
        },
      ]);

      const outOfStock = lowStock.filter((p: any) => p.availableQuantity <= 0);
      const critical = lowStock.filter(
        (p: any) => p.availableQuantity > 0 && p.availableQuantity <= (p.minStock || 0) * 0.5
      );
      const warning = lowStock.filter(
        (p: any) => p.availableQuantity > (p.minStock || 0) * 0.5 && p.availableQuantity <= (p.minStock || 0)
      );

      return res.status(200).json({
        success: true,
        result: {
          summary: {
            total: lowStock.length,
            outOfStock: outOfStock.length,
            critical: critical.length,
            warning: warning.length,
          },
          outOfStock,
          critical,
          warning,
        },
        message: 'Low stock alerts retrieved',
      });
    } catch (error: unknown) {
      const err = error as { message?: string };
      return res.status(500).json({
        success: false,
        result: null,
        message: err?.message || 'Failed to get low stock alerts',
      });
    }
  },

  // Get inventory valuation
  getInventoryValuation: async (req: Request, res: Response) => {
    try {
      const products = await ProductModel.find({
        removed: false,
        enabled: true,
        trackStock: true,
      })
        .select('name sku stockQuantity costPrice price category')
        .populate('category', 'name')
        .exec();

      let totalCostValue = 0;
      let totalRetailValue = 0;
      const byCategory: Record<string, { costValue: number; retailValue: number; count: number }> = {};

      for (const product of products) {
        const qty = Math.max(0, Number(product.stockQuantity) || 0);
        const costValue = qty * (Number(product.costPrice) || 0);
        const retailValue = qty * (Number(product.price) || 0);
        totalCostValue += costValue;
        totalRetailValue += retailValue;

        const catName = product.category?.name || 'Uncategorized';
        if (!byCategory[catName]) {
          byCategory[catName] = { costValue: 0, retailValue: 0, count: 0 };
        }
        byCategory[catName].costValue += costValue;
        byCategory[catName].retailValue += retailValue;
        byCategory[catName].count += 1;
      }

      totalCostValue = round2(totalCostValue);
      totalRetailValue = round2(totalRetailValue);
      const potentialProfit = round2(totalRetailValue - totalCostValue);
      const marginPercent =
        totalRetailValue > 0 ? Number(((potentialProfit / totalRetailValue) * 100).toFixed(1)) : 0;

      return res.status(200).json({
        success: true,
        result: {
          summary: {
            totalProducts: products.length,
            totalCostValue,
            totalRetailValue,
            potentialProfit,
            marginPercent,
          },
          byCategory,
          products: products.map((p: any) => {
            const qty = Math.max(0, Number(p.stockQuantity) || 0);
            return {
              _id: p._id,
              name: p.name,
              sku: p.sku,
              stockQuantity: p.stockQuantity,
              costPrice: p.costPrice,
              price: p.price,
              costValue: round2(qty * (Number(p.costPrice) || 0)),
              retailValue: round2(qty * (Number(p.price) || 0)),
              category: p.category?.name || 'Uncategorized',
            };
          }),
        },
        message: 'Inventory valuation retrieved',
      });
    } catch (error: unknown) {
      const err = error as { message?: string };
      return res.status(500).json({
        success: false,
        result: null,
        message: err?.message || 'Failed to get inventory valuation',
      });
    }
  },

  // Get payment methods breakdown (groups by Payment.paymentMode joined to PaymentMode)
  getPaymentBreakdown: async (req: Request, res: Response) => {
    try {
      const days = clampInt(req.query.days, 30, 1, 3650);
      const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

      const payments = await PaymentModel.aggregate([
        { $match: { removed: false, created: { $gte: startDate } } },
        {
          $group: {
            _id: '$paymentMode',
            total: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
        {
          $lookup: {
            from: 'paymentmodes',
            localField: '_id',
            foreignField: '_id',
            as: 'mode',
          },
        },
        { $unwind: { path: '$mode', preserveNullAndEmptyArrays: true } },
        { $sort: { total: -1 } },
        {
          $project: {
            _id: 1,
            method: { $ifNull: ['$mode.name', 'Unspecified'] },
            total: 1,
            count: 1,
          },
        },
      ]);

      const total = round2(payments.reduce((sum: number, p: any) => sum + (Number(p.total) || 0), 0));

      return res.status(200).json({
        success: true,
        result: {
          total,
          breakdown: payments.map((p: any) => ({
            method: p.method || 'Unspecified',
            amount: round2(Number(p.total) || 0),
            count: p.count,
            percentage: total > 0 ? Number((((Number(p.total) || 0) / total) * 100).toFixed(1)) : 0,
          })),
        },
        message: 'Payment breakdown retrieved',
      });
    } catch (error: unknown) {
      const err = error as { message?: string };
      return res.status(500).json({
        success: false,
        result: null,
        message: err?.message || 'Failed to get payment breakdown',
      });
    }
  },

  // Get customer leaderboard (excludes guest / null clients)
  getTopCustomers: async (req: Request, res: Response) => {
    try {
      const limit = clampInt(req.query.limit, 10, 1, 100);
      const days = clampInt(req.query.days, 365, 1, 3650);
      const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

      const topCustomers = await InvoiceModel.aggregate([
        {
          $match: {
            removed: false,
            created: { $gte: startDate },
            status: ACTIVE_INVOICE_STATUSES,
            client: { $ne: null },
            isGuest: { $ne: true },
          },
        },
        {
          $group: {
            _id: '$client',
            totalSpent: { $sum: NET_TOTAL_EXPR },
            orderCount: { $sum: 1 },
            lastOrder: { $max: '$created' },
          },
        },
        { $sort: { totalSpent: -1 } },
        { $limit: limit },
        {
          $lookup: {
            from: 'clients',
            let: { clientId: '$_id' },
            pipeline: [
              { $match: { $expr: { $and: [{ $eq: ['$_id', '$$clientId'] }, { $eq: ['$removed', false] }] } } },
            ],
            as: 'client',
          },
        },
        { $unwind: { path: '$client', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            _id: 1,
            name: '$client.name',
            email: '$client.email',
            phone: '$client.phone',
            totalSpent: 1,
            orderCount: 1,
            lastOrder: 1,
          },
        },
      ]);

      return res.status(200).json({
        success: true,
        result: topCustomers,
        message: 'Top customers retrieved',
      });
    } catch (error: unknown) {
      const err = error as { message?: string };
      return res.status(500).json({
        success: false,
        result: null,
        message: err?.message || 'Failed to get top customers',
      });
    }
  },
};

module.exports = dashboardController;

export {};