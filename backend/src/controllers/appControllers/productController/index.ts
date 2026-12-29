const mongoose = require('mongoose');
const createCRUDController = require('@/controllers/middlewaresControllers/createCRUDController');

const summary = require('./summary');

import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '@/types/common';

function modelController() {
  const Model = mongoose.model('Product');
  const InventoryStockModel = mongoose.model('InventoryStock');
  const methods = createCRUDController('Product');

  methods.create = async (req: Request, res: Response) => {
    const {
      name,
      sku,
      description,
      category,
      price,
      costPrice = 0,
      stockQuantity = 0,
      minStock = 0,
      unit,
      taxRate = 0,
      enabled,
      trackStock = true,
      allowBackorder = false,
      station,
      prepTime,
      modifierGroups,
      image,
    } = req.body;

    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ success: false, result: null, message: 'Product name is required' });
    }
    const numericPrice = Number(price);
    const numericCost = Number(costPrice);
    const numericStock = Number(stockQuantity);
    const numericMinStock = Number(minStock);
    const numericTax = Number(taxRate);
    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      return res.status(400).json({ success: false, result: null, message: 'Price must be a non-negative number' });
    }
    if (!Number.isFinite(numericCost) || numericCost < 0) {
      return res.status(400).json({ success: false, result: null, message: 'Cost price must be a non-negative number' });
    }
    if (!Number.isFinite(numericStock) || numericStock < 0) {
      return res.status(400).json({ success: false, result: null, message: 'Stock quantity must be a non-negative number' });
    }
    if (!Number.isFinite(numericMinStock) || numericMinStock < 0) {
      return res.status(400).json({ success: false, result: null, message: 'Minimum stock must be a non-negative number' });
    }
    if (!Number.isFinite(numericTax) || numericTax < 0 || numericTax > 100) {
      return res.status(400).json({ success: false, result: null, message: 'Tax rate must be between 0 and 100' });
    }

    const adminId = (req as AuthenticatedRequest).admin?._id;
    const isTracked = Boolean(trackStock);
    const payload: Record<string, unknown> = {
      name: name.trim(),
      sku,
      description,
      category: category || undefined,
      price: numericPrice,
      costPrice: numericCost,
      stockQuantity: numericStock,
      minStock: numericMinStock,
      unit,
      taxRate: numericTax,
      trackStock: isTracked,
      allowBackorder: Boolean(allowBackorder),
      enabled: enabled !== undefined ? Boolean(enabled) : true,
      createdBy: adminId,
      created: new Date(),
      updated: new Date(),
    };
    if (station && ['kitchen', 'barista', 'counter'].includes(station)) payload.station = station;
    if (prepTime !== undefined && Number.isFinite(Number(prepTime)) && Number(prepTime) >= 0) {
      payload.prepTime = Number(prepTime);
    }
    if (Array.isArray(modifierGroups)) payload.modifierGroups = modifierGroups;
    if (typeof image === 'string') payload.image = image.trim();

    const result = await new Model(payload).save();

    // Record opening stock movement so ledger stays in sync with stockQuantity.
    if (isTracked && numericStock > 0) {
      await new InventoryStockModel({
        product: result._id,
        type: 'in',
        quantity: numericStock,
        unitCost: numericCost,
        costTotal: Math.round((numericCost * numericStock + Number.EPSILON) * 100) / 100,
        reference: result._id.toString(),
        referenceModel: 'Product',
        notes: 'Opening stock',
        createdBy: adminId,
        created: new Date(),
        updated: new Date(),
      }).save();
    }

    return res.status(200).json({
      success: true,
      result,
      message: 'Product created successfully',
    });
  };

  // Prevent direct edits to stockQuantity/reservedQuantity bypassing the inventory ledger.
  const baseUpdate = methods.update;
  methods.update = async (req: Request, res: Response) => {
    if (req.body && typeof req.body === 'object') {
      const sanitized = { ...req.body };
      delete sanitized.stockQuantity;
      delete sanitized.reservedQuantity;

      if (sanitized.price !== undefined && (!Number.isFinite(Number(sanitized.price)) || Number(sanitized.price) < 0)) {
        return res.status(400).json({ success: false, result: null, message: 'Price must be a non-negative number' });
      }
      if (sanitized.costPrice !== undefined && (!Number.isFinite(Number(sanitized.costPrice)) || Number(sanitized.costPrice) < 0)) {
        return res.status(400).json({ success: false, result: null, message: 'Cost price must be a non-negative number' });
      }
      if (sanitized.minStock !== undefined && (!Number.isFinite(Number(sanitized.minStock)) || Number(sanitized.minStock) < 0)) {
        return res.status(400).json({ success: false, result: null, message: 'Minimum stock must be a non-negative number' });
      }
      if (sanitized.taxRate !== undefined && (!Number.isFinite(Number(sanitized.taxRate)) || Number(sanitized.taxRate) < 0 || Number(sanitized.taxRate) > 100)) {
        return res.status(400).json({ success: false, result: null, message: 'Tax rate must be between 0 and 100' });
      }
      req.body = sanitized;
    }
    return baseUpdate(req, res);
  };

  methods.summary = (req: Request, res: Response) => summary(Model, req, res);
  return methods;
}

module.exports = modelController();

export {};
