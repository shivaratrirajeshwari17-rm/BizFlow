const custom = require('@/controllers/pdfController');
const mongoose = require('mongoose');
const path = require('path');

import type { Request, Response } from 'express';

const ALLOWED_PDF_MODELS = new Set(['Invoice', 'Quote', 'Payment', 'Offer']);

const downloadPdf = async (
  req: Request,
  res: Response,
  { directory, id }: { directory: string; id: string }
) => {
  try {
    const modelName = directory.slice(0, 1).toUpperCase() + directory.slice(1).toLowerCase();
    if (!ALLOWED_PDF_MODELS.has(modelName) || !mongoose.models[modelName]) {
      return res.status(404).json({
        success: false,
        result: null,
        message: 'PDF resource not found',
      });
    }
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        result: null,
        message: 'Invalid ID',
      });
    }

    const Model = mongoose.model(modelName);
    const result = await Model.findOne({
      _id: id,
      removed: false,
    }).exec();

    if (!result) {
      return res.status(404).json({
        success: false,
        result: null,
        message: 'Document not found',
      });
    }

    const fileId = modelName.toLowerCase() + '-' + result._id + '.pdf';
    const folderPath = modelName.toLowerCase();
    const targetLocation = path.join(__dirname, '../../public/download', folderPath, fileId);
    await custom.generatePdf(
      modelName,
      { filename: folderPath, format: 'A4', targetLocation },
      result,
      async () => {
        return res.download(targetLocation, (error: unknown) => {
          if (error && !res.headersSent) {
            return res.status(500).json({
              success: false,
              result: null,
              message: "Couldn't find file",
            });
          }
        });
      }
    );
  } catch (error: unknown) {
    if (res.headersSent) return;
    const err = error as { name?: string; message?: string };
    if (err?.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        result: null,
        message: 'Required fields are not supplied',
      });
    } else if (err?.name === 'CastError' || err?.name === 'BSONTypeError') {
      return res.status(400).json({
        success: false,
        result: null,
        message: 'Invalid ID',
      });
    } else {
      return res.status(500).json({
        success: false,
        result: null,
        message: 'Failed to generate PDF',
      });
    }
  }
};

module.exports = downloadPdf;

export {};
