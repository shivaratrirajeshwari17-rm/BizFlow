const Joi = require('joi');
const schema = Joi.object({
  isGuest: Joi.boolean().optional(),
  client: Joi.alternatives().try(Joi.string(), Joi.object()).optional(),
  // number/year are generated server-side (atomic counter); client must not supply them
  number: Joi.number().optional(),
  year: Joi.number().optional(),
  status: Joi.string()
    .valid('draft', 'pending', 'sent', 'refunded', 'cancelled', 'on hold')
    .required(),
  notes: Joi.string().allow('').optional(),
  currency: Joi.string().optional(),
  discount: Joi.number().min(0).optional(),
  // date/expiredDate default server-side when not provided
  expiredDate: Joi.date().optional(),
  date: Joi.date().optional(),
  // array cannot be empty
  items: Joi.array()
    .min(1)
    .items(
      Joi.object({
        _id: Joi.string().allow('').optional(),
        product: Joi.alternatives().try(Joi.string(), Joi.object()).allow(null, ''),
        itemName: Joi.string().trim().min(1).required(),
        description: Joi.string().allow('').optional(),
        quantity: Joi.number().positive().required(),
        price: Joi.number().min(0).required(),
        // total is computed server-side; client may omit it
        total: Joi.number().optional(),
      }).required()
    )
    .required(),
  taxRate: Joi.number().min(0).max(100).required(),
});

module.exports = schema;

export {};
