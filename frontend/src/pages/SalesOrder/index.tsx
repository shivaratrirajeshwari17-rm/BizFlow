import CrudModule from '@/modules/CrudModule/CrudModule';
import SalesOrderForm from '@/forms/SalesOrderForm';
import { Tag } from 'antd';
import dayjs from 'dayjs';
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
  const { dateFormat } = useDate();
  const { moneyFormatter } = useMoney();
  const entity = 'salesorder';
  const searchConfig = {
    displayLabels: ['number'],
    searchFields: 'number',
  };
  const deleteModalLabels = ['number'];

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
