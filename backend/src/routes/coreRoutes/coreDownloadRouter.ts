const downloadPdf = require('@/handlers/downloadHandler/downloadPdf');
const express = require('express');
const mongoose = require('mongoose');

import type { Request, Response } from 'express';

const router = express.Router();
const ALLOWED_DIRECTORIES = new Set(['invoice', 'quote', 'payment', 'offer']);

router.route('/:directory/:file').get(function (req: Request, res: Response) {
  try {
    const directory = String(req.params.directory || '').toLowerCase();
    const file = String(req.params.file || '');
    if (!ALLOWED_DIRECTORIES.has(directory)) {
      return res.status(404).json({
        success: false,
        result: null,
        message: 'PDF resource not found',
      });
    }
    const prefix = `${directory}-`;
    if (!file.startsWith(prefix) || !file.endsWith('.pdf')) {
      return res.status(400).json({
        success: false,
        result: null,
        message: 'Invalid PDF filename format',
      });
    }
    const id = file.slice(prefix.length, -4);
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        result: null,
        message: 'Invalid document ID',
      });
    }
    return downloadPdf(req, res, { directory, id });
  } catch {
    return res.status(500).json({
      success: false,
      result: null,
      message: 'Failed to process PDF download request',
    });
  }
});

module.exports = router;

export {};
