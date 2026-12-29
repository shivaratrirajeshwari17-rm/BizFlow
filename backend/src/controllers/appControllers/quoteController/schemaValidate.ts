const Joi = require('joi');

const schema = Joi.object({
  client: Joi.alternatives().try(Joi.string(), Joi.object()).required(),
  number: Joi.number().optional(),
  year: Joi.number().optional(),
  status: Joi.string().required(),
  notes: Joi.string().allow(''),
  currency: Joi.string().optional(),
  discount: Joi.number().min(0).optional(),
  expiredDate: Joi.date().optional(),
  date: Joi.date().optional(),
  items: Joi.array()
    .items(
      Joi.object({
        _id: Joi.string().allow('').optional(),
        product: Joi.alternatives().try(Joi.string(), Joi.object()).allow(null, ''),
        itemName: Joi.string().required(),
        description: Joi.string().allow(''),
        quantity: Joi.number().required(),
        price: Joi.number().required(),
        total: Joi.number().optional(),
      }).required()
    )
    .required(),
  taxRate: Joi.alternatives().try(Joi.number(), Joi.string()).required(),
});

module.exports = schema;

export {};
