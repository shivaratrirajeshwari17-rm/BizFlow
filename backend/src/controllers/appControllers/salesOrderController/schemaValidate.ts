const Joi = require('joi');

const itemSchema = Joi.object({
  _id: Joi.string().allow('').optional(),
  product: Joi.alternatives()
    .try(Joi.string().allow(''), Joi.object().unknown(true))
    .optional()
    .allow(null, ''),
  itemName: Joi.string().required(),
  description: Joi.string().allow(''),
  quantity: Joi.number().min(1).default(1),
  price: Joi.number().min(0).default(0),
  total: Joi.number().optional(),
});

const schema = Joi.object({
  number: Joi.number().optional(),
  year: Joi.number().optional(),
  date: Joi.date().required(),
  expiredDate: Joi.date().required(),
  client: Joi.alternatives().try(Joi.string(), Joi.object().unknown(true)).optional(),
  items: Joi.array().items(itemSchema).min(1).required(),
  taxRate: Joi.alternatives().try(Joi.number(), Joi.string()).default(0),
  discount: Joi.number().min(0).default(0),
  currency: Joi.string().default('NA'),
  status: Joi.string()
    .valid('draft', 'pending', 'confirmed', 'shipped', 'delivered', 'cancelled', 'invoiced')
    .default('draft'),
  notes: Joi.string().allow(''),
});

module.exports = schema;

export {};
