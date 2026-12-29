import { useState } from 'react';
import CrudModule from '@/modules/CrudModule/CrudModule';
import SalesOrderForm from '@/forms/SalesOrderForm';
import { Button, Popconfirm, Tag, notification } from 'antd';
import dayjs from 'dayjs';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { crud } from '@/redux/crud/actions';
import { request } from '@/request';
import { useDate, useMoney } from '@/settings';
import useLanguage from '@/locale/useLanguage';

const statusColors: Record<string, string> = {
  draft: 'default',
  pending: 'blue',
  confirmed: 'purple',
  shipped: 'orange',
  delivered: 'green',
  cancelled: 'red',
  invoiced: 'cyan',
};

export default function SalesOrder() {
  const translate = useLanguage();
  const dispatch: any = useDispatch();
  const navigate = useNavigate();
  const { dateFormat } = useDate();
  const { moneyFormatter } = useMoney();
  const [convertingId, setConvertingId] = useState<string | null>(null);
  const entity = 'salesorder';
  const searchConfig = {
    displayLabels: ['number'],
    searchFields: 'number',
  };
  const deleteModalLabels = ['number'];

  const handleConvert = async (record: any) => {
    if (!record?._id || convertingId) return;
    setConvertingId(record._id);
    try {
      const res = await request.convert({ entity, id: record._id });
      if (res?.success && (res.result as any)?._id) {
        notification.success({ message: translate('Converted to invoice successfully') });
        dispatch(crud.list({ entity }));
        navigate(`/invoice/read/${(res.result as any)._id}`);
      } else {
        notification.error({ message: res?.message || translate('Failed to convert sales order') });
      }
    } catch {
      notification.error({ message: translate('Failed to convert sales order') });
    } finally {
      setConvertingId(null);
    }
  };

  const dataTableColumns = [
    {
      title: translate('Order Number'),
      dataIndex: 'number',
    },
    {
      title: translate('Client'),
      dataIndex: ['client', 'name'],
    },
    {
      title: translate('Date'),
      dataIndex: 'date',
      render: (date: any) => (date ? dayjs(date).format(dateFormat) : '-'),
    },
    {
      title: translate('Expected Delivery'),
      dataIndex: 'expiredDate',
      render: (date: any) => (date ? dayjs(date).format(dateFormat) : '-'),
    },
    {
      title: translate('Total'),
      dataIndex: 'total',
      render: (total: any, record: any) =>
        moneyFormatter({ amount: total, currency_code: record.currency }),
    },
    {
      title: translate('Status'),
      dataIndex: 'status',
      render: (status: string) => (
        <Tag color={statusColors[status] || 'default'}>{translate(status || 'draft')}</Tag>
      ),
    },
    {
      title: translate('Invoice'),
      key: 'convert',
      render: (_: any, record: any) => {
        if (record.status === 'invoiced' || record.convertedInvoice) {
          const invoiceId =
            typeof record.convertedInvoice === 'object'
              ? record.convertedInvoice?._id
              : record.convertedInvoice;
          return (
            <Button
              size="small"
              type="link"
              disabled={!invoiceId}
              onClick={(e) => {
                e.stopPropagation();
                if (invoiceId) navigate(`/invoice/read/${invoiceId}`);
              }}
            >
              {translate('View Invoice')}
            </Button>
          );
        }
        if (record.status === 'cancelled') return null;
        return (
          <Popconfirm
            title={translate('Convert this sales order to an invoice?')}
            onConfirm={() => handleConvert(record)}
          >
            <Button
              size="small"
              type="primary"
              loading={convertingId === record._id}
              disabled={convertingId !== null}
              onClick={(e) => e.stopPropagation()}
            >
              {translate('Convert')}
            </Button>
          </Popconfirm>
        );
      },
    },
  ];

  const readColumns = [
    { title: translate('Order Number'), dataIndex: 'number' },
    { title: translate('Client'), dataIndex: 'client.name' },
    { title: translate('Date'), dataIndex: 'date', isDate: true },
    { title: translate('Expected Delivery'), dataIndex: 'expiredDate', isDate: true },
    { title: translate('Sub Total'), dataIndex: 'subTotal' },
    { title: translate('Tax Rate (%)'), dataIndex: 'taxRate' },
    { title: translate('Tax Total'), dataIndex: 'taxTotal' },
    { title: translate('Discount'), dataIndex: 'discount' },
    { title: translate('Total'), dataIndex: 'total' },
    { title: translate('Status'), dataIndex: 'status' },
    { title: translate('Notes'), dataIndex: 'notes' },
  ];

  const Labels = {
    PANEL_TITLE: translate('sales_order'),
    DATATABLE_TITLE: translate('sales_order_list'),
    ADD_NEW_ENTITY: translate('add_new_sales_order'),
    ENTITY_NAME: translate('sales_order'),
  };

  const config = {
    entity,
    ...Labels,
    dataTableColumns,
    readColumns,
    searchConfig,
    deleteModalLabels,
  };

  return (
    <CrudModule
      createForm={<SalesOrderForm />}
      updateForm={<SalesOrderForm isUpdateForm />}
      config={config}
    />
  );
}
