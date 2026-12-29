import { useState, useEffect } from 'react';
import { Form, Button } from 'antd';
import dayjs from 'dayjs';
import { useSelector, useDispatch } from 'react-redux';
import { erp } from '@/redux/erp/actions';
import { selectUpdatedItem } from '@/redux/erp/selectors';

import useLanguage from '@/locale/useLanguage';

import Loading from '@/components/Loading';

import calculate from '@/utils/calculate';
import PaymentForm from '@/forms/PaymentForm';
import { useNavigate } from 'react-router-dom';

export default function UpdatePayment({ config, currentInvoice }: any) {
  const translate = useLanguage();
  const navigate = useNavigate();
  let { entity } = config;
  const dispatch: any = useDispatch();

  const { isLoading, isSuccess }: any = useSelector(selectUpdatedItem);

  const [form] = Form.useForm();

  const [maxAmount, setMaxAmount]: any = useState(0);

  useEffect(() => {
    if (currentInvoice) {
      const credit = Number(currentInvoice.credit || 0);
      const total = Number(currentInvoice.total || 0);
      const discount = Number(currentInvoice.discount || 0);
      const amount = Number(currentInvoice.amount || 0);
      const totalDue = Math.max(0, calculate.sub(total, discount));
      const creditExcludingCurrent = Math.max(0, calculate.sub(credit, amount));

      setMaxAmount(Math.max(0, calculate.sub(totalDue, creditExcludingCurrent)));
      const newInvoiceValues = { ...currentInvoice };
      if (newInvoiceValues.date) {
        newInvoiceValues.date = dayjs(newInvoiceValues.date);
      }
      form.setFieldsValue(newInvoiceValues);
    }
  }, [currentInvoice]);

  useEffect(() => {
    if (isSuccess) {
      form.resetFields();
      dispatch(erp.resetAction({ actionType: 'update' }));
      dispatch(erp.list({ entity }));
      navigate(`/${entity.toLowerCase()}/read/${currentInvoice._id}`);
    }
  }, [isSuccess]);

  const onSubmit = (fieldsValue: any) => {
    if (currentInvoice) {
      const invoiceId = currentInvoice.invoiceId || currentInvoice.invoice?._id || currentInvoice.invoice;
      const client = currentInvoice.client?._id || currentInvoice.client;
      fieldsValue = {
        ...fieldsValue,
        ...(invoiceId ? { invoice: invoiceId } : {}),
        ...(client ? { client } : {}),
      };
    }

    dispatch(
      erp.update({
        entity,
        id: currentInvoice._id,
        jsonData: fieldsValue,
      })
    );
  };

  return (
    <>
      <Loading isLoading={isLoading}>
        <Form form={form} layout="vertical" onFinish={onSubmit}>
          <PaymentForm maxAmount={maxAmount} />
          <Form.Item>
            <Button type="primary" htmlType="submit" loading={isLoading} disabled={isLoading}>
              {translate('Update')}
            </Button>
          </Form.Item>
        </Form>
      </Loading>
    </>
  );
}
