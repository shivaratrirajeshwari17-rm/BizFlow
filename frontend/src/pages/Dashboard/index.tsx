import { useEffect, useState } from 'react';
import { Row, Col, Card, Statistic, Spin, Alert, Typography, Tabs, Button, Empty, Tag, Divider } from 'antd';
import {
  DollarOutlined,
  FileTextOutlined,
  ShoppingCartOutlined,
  UserOutlined,
  ExclamationCircleOutlined,
  DownOutlined,
  UpOutlined,
  StockOutlined,
  CreditCardOutlined,
  TeamOutlined,
  ShoppingOutlined,
  BarChartOutlined,
  LineChartOutlined,
  PieChartOutlined,
  SyncOutlined,
} from '@ant-design/icons';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { request } from '@/request';
import useLanguage from '@/locale/useLanguage';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { RootState } from '@/redux/store';

const { Title, Text } = Typography;

interface DashboardData {
  revenue: {
    thisMonth: number;
    lastMonth: number;
    thisWeek: number;
    thisYear: number;
    changePercent: number;
  };
  invoices: {
    thisMonth: number;
    thisWeek: number;
  };
  outstanding: {
    amount: number;
    count: number;
  };
  overdue: {
    amount: number;
    count: number;
  };
  products: {
    total: number;
    lowStock: number;
    outOfStock: number;
  };
  customers: {
    total: number;
    newThisMonth: number;
  };
  salesOrders: {
    total: number;
    pending: number;
  };
  quotes: {
    total: number;
    pending: number;
  };
  recentActivity: {
    invoices: any[];
    payments: any[];
  };
}

const COLORS = ['#52008c', '#1890ff', '#52c41a', '#faad14', '#f5222d', '#722ed1', '#13c2c2', '#eb2f96'];

const Dashboard = () => {
  const translate = useLanguage();
  const navigate = useNavigate();
  const auth = useSelector((state: RootState) => state.auth);
  const token = auth?.current?.token;
  const settings = useSelector((state: RootState) => state.settings);
  const rawCurrency =
    settings?.result?.money_format_settings?.default_currency_code ??
    settings?.money_format_settings?.default_currency_code;
  const currency =
    typeof rawCurrency === 'string' && /^[A-Z]{3}$/i.test(rawCurrency) && rawCurrency.toUpperCase() !== 'NA'
      ? rawCurrency.toUpperCase()
      : 'USD';

  const [data, setData] = useState<DashboardData | null>(null);
  const [revenueChart, setRevenueChart] = useState<{ labels: string[]; data: number[] }>({ labels: [], data: [] });
  const [topProducts, setTopProducts] = useState<any[]>([]);
  const [lowStock, setLowStock] = useState<any>(null);
  const [inventoryValuation, setInventoryValuation] = useState<any>(null);
  const [paymentBreakdown, setPaymentBreakdown] = useState<any>(null);
  const [topCustomers, setTopCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');

  const formatCurrency = (amount: number) => {
    const safeAmount = Number.isFinite(Number(amount)) ? Number(amount) : 0;
    try {
      return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(safeAmount);
    } catch {
      return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(safeAmount);
    }
  };

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat('en-US').format(Number(num) || 0);
  };

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [
        overviewRes,
        revenueChartRes,
        topProductsRes,
        lowStockRes,
        inventoryValuationRes,
        paymentBreakdownRes,
        topCustomersRes,
      ] = await Promise.all([
        request.get({ entity: '/dashboard/overview' }),
        request.get({ entity: '/dashboard/revenue-chart' }),
        request.get({ entity: '/dashboard/top-products?limit=5' }),
        request.get({ entity: '/dashboard/low-stock' }),
        request.get({ entity: '/dashboard/inventory-valuation' }),
        request.get({ entity: '/dashboard/payment-breakdown' }),
        request.get({ entity: '/dashboard/top-customers?limit=5' }),
      ]);

      if (overviewRes?.success && overviewRes.result) setData(overviewRes.result as DashboardData);
      if (revenueChartRes?.success && revenueChartRes.result) {
        const rc = revenueChartRes.result as { labels?: string[]; data?: number[] };
        setRevenueChart({ labels: Array.isArray(rc.labels) ? rc.labels : [], data: Array.isArray(rc.data) ? rc.data : [] });
      }
      if (topProductsRes?.success) setTopProducts(Array.isArray(topProductsRes.result) ? topProductsRes.result : []);
      if (lowStockRes?.success) setLowStock(lowStockRes.result);
      if (inventoryValuationRes?.success) setInventoryValuation(inventoryValuationRes.result);
      if (paymentBreakdownRes?.success) setPaymentBreakdown(paymentBreakdownRes.result);
      if (topCustomersRes?.success) setTopCustomers(Array.isArray(topCustomersRes.result) ? topCustomersRes.result : []);
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [token]);

  if (loading) {
    return (
      <div style={{ padding: 24, textAlign: 'center' }}>
        <Spin size="large">{translate('loading')}</Spin>
      </div>
    );
  }

  if (!data) {
    return (
      <div style={{ margin: 24 }}>
        <Alert
          title={translate('failed_to_load_dashboard')}
          type="error"
          showIcon
          action={
            <Button size="small" type="primary" onClick={fetchDashboardData}>
              {translate('retry')}
            </Button>
          }
        />
      </div>
    );
  }

  const stats = [
    {
      title: translate('revenue_this_month'),
      value: formatCurrency(data.revenue?.thisMonth || 0),
      icon: <DollarOutlined style={{ color: '#52c41a' }} />,
      change:
        (data.revenue?.changePercent || 0) >= 0
          ? `+${data.revenue?.changePercent || 0}%`
          : `${data.revenue?.changePercent || 0}%`,
      changeIcon: (data.revenue?.changePercent || 0) >= 0 ? <UpOutlined /> : <DownOutlined />,
      changeColor: (data.revenue?.changePercent || 0) >= 0 ? '#52c41a' : '#ff4d4f',
    },
    {
      title: translate('invoices_this_month'),
      value: formatNumber(data.invoices?.thisMonth || 0),
      icon: <FileTextOutlined style={{ color: '#1890ff' }} />,
      subTitle: `${data.invoices?.thisWeek || 0} ${translate('this_week')}`,
    },
    {
      title: translate('outstanding_amount'),
      value: formatCurrency(data.outstanding?.amount || 0),
      icon: <ShoppingCartOutlined style={{ color: '#faad14' }} />,
      subTitle: `${data.outstanding?.count || 0} ${translate('invoices')}`,
    },
    {
      title: translate('overdue_amount'),
      value: formatCurrency(data.overdue?.amount || 0),
      icon: <ExclamationCircleOutlined style={{ color: '#ff4d4f' }} />,
      subTitle: `${data.overdue?.count || 0} ${translate('invoices')}`,
    },
    {
      title: translate('total_products'),
      value: formatNumber(data.products?.total || 0),
      icon: <StockOutlined style={{ color: '#722ed1' }} />,
      subTitle: `${data.products?.lowStock || 0} ${translate('low_stock')}, ${data.products?.outOfStock || 0} ${translate('out_of_stock')}`,
    },
    {
      title: translate('total_customers'),
      value: formatNumber(data.customers?.total || 0),
      icon: <UserOutlined style={{ color: '#13c2c2' }} />,
      subTitle: `+${data.customers?.newThisMonth || 0} ${translate('this_month')}`,
    },
    {
      title: translate('sales_orders'),
      value: formatNumber(data.salesOrders?.total || 0),
      icon: <ShoppingOutlined style={{ color: '#2f54eb' }} />,
      subTitle: `${data.salesOrders?.pending || 0} ${translate('pending')}`,
    },
    {
      title: translate('quotes'),
      value: formatNumber(data.quotes?.total || 0),
      icon: <FileTextOutlined style={{ color: '#eb2f96' }} />,
      subTitle: `${data.quotes?.pending || 0} ${translate('pending')}`,
    },
  ];

  const recentInvoices = Array.isArray(data.recentActivity?.invoices) ? data.recentActivity.invoices : [];
  const recentPayments = Array.isArray(data.recentActivity?.payments) ? data.recentActivity.payments : [];
  const valuationByCategory = inventoryValuation?.byCategory && typeof inventoryValuation.byCategory === 'object'
    ? Object.entries(inventoryValuation.byCategory).map(([name, cat]: [string, any], i) => ({
        name,
        value: Number(cat?.retailValue) || 0,
        color: COLORS[i % COLORS.length],
      }))
    : [];
  const breakdownItems = Array.isArray(paymentBreakdown?.breakdown) ? paymentBreakdown.breakdown : [];

  const tabItems = [
    {
      key: 'overview',
      label: (
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <BarChartOutlined /> {translate('overview')}
        </span>
      ),
      children: (
        <div style={{ padding: 24 }}>
          <Card
            title={
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <LineChartOutlined /> {translate('revenue_trend')}
              </span>
            }
            style={{ marginBottom: 24, borderRadius: 8 }}
          >
            <div style={{ height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={(revenueChart.labels || []).map((label, i) => ({
                    name: label,
                    value: Number(revenueChart.data?.[i]) || 0,
                  }))}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="name" stroke="#999" fontSize={12} />
                  <YAxis stroke="#999" fontSize={12} tickFormatter={(v) => formatCurrency(v)} />
                  <Tooltip formatter={(value: any) => [formatCurrency(Number(value) || 0), translate('revenue')]} />
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke="#52008c"
                    strokeWidth={2}
                    dot={{ fill: '#52008c', strokeWidth: 2, r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Row gutter={[16, 16]}>
            <Col xs={24} lg={12}>
              <Card
                title={
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <ShoppingOutlined /> {translate('top_products')}
                  </span>
                }
                style={{ borderRadius: 8 }}
              >
                {topProducts.length === 0 ? (
                  <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={translate('no_sales_data')} style={{ padding: 32 }} />
                ) : (
                  <div style={{ maxHeight: 400, overflow: 'auto' }}>
                    {topProducts.map((product, index) => (
                      <div
                        key={product._id || index}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          padding: '12px 0',
                          borderBottom: index < topProducts.length - 1 ? '1px solid #f0f0f0' : 'none',
                        }}
                      >
                        <div
                          style={{
                            width: 28,
                            height: 28,
                            borderRadius: '50%',
                            background: COLORS[index % COLORS.length],
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#fff',
                            fontWeight: 600,
                            fontSize: 12,
                            marginRight: 12,
                          }}
                        >
                          {index + 1}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {product.name}
                          </div>
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            {product.totalQuantity} {translate('units_sold')} • {formatCurrency(product.totalRevenue)} {translate('revenue')}
                          </Text>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontWeight: 600, color: '#52008c' }}>{formatCurrency(product.totalRevenue)}</div>
                          <Text type="secondary" style={{ fontSize: 11 }}>
                            {product.orderCount} {translate('orders')}
                          </Text>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </Col>

            <Col xs={24} lg={12}>
              <Card
                title={
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <ExclamationCircleOutlined /> {translate('low_stock_alerts')}
                  </span>
                }
                style={{ borderRadius: 8 }}
              >
                {(lowStock?.summary?.total || 0) > 0 ? (
                  <div style={{ maxHeight: 400, overflow: 'auto' }}>
                    {[
                      { items: lowStock?.outOfStock || [], label: translate('out_of_stock'), color: '#ff4d4f' },
                      { items: lowStock?.critical || [], label: translate('critical'), color: '#faad14' },
                      { items: lowStock?.warning || [], label: translate('warning'), color: '#1890ff' },
                    ].map(
                      (group) =>
                        group.items.length > 0 && (
                          <div key={group.label}>
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 8,
                                padding: '8px 0 4px',
                                color: group.color,
                                fontWeight: 500,
                                fontSize: 12,
                                textTransform: 'uppercase',
                              }}
                            >
                              <ExclamationCircleOutlined style={{ color: group.color }} /> {group.label} ({group.items.length})
                            </div>
                            {group.items.map((product: any) => {
                              const categoryLabel =
                                typeof product.category === 'string'
                                  ? product.category
                                  : product.category?.name || translate('uncategorized');
                              return (
                                <div
                                  key={product._id}
                                  style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    padding: '8px 0',
                                    borderBottom: '1px solid #f5f5f5',
                                  }}
                                >
                                  <div style={{ minWidth: 0 }}>
                                    <div style={{ fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                      {product.name}
                                    </div>
                                    <Text type="secondary" style={{ fontSize: 11 }}>
                                      {product.sku || ''} • {categoryLabel}
                                    </Text>
                                  </div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, textAlign: 'right' }}>
                                    <span style={{ fontWeight: 600, color: group.color }}>
                                      {product.availableQuantity} / {product.minStock} {product.unit}
                                    </span>
                                    <span style={{ color: '#999', fontSize: 12 }}>
                                      {formatCurrency(Math.max(0, Number(product.stockQuantity) || 0) * (Number(product.costPrice) || 0))}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )
                    )}
                  </div>
                ) : (
                  <div style={{ textAlign: 'center', padding: 32 }}>
                    <ExclamationCircleOutlined style={{ fontSize: 48, color: '#52c41a', marginBottom: 16 }} />
                    <div>
                      <Text type="secondary">{translate('all_products_stocked')}</Text>
                    </div>
                  </div>
                )}
              </Card>
            </Col>
          </Row>
        </div>
      ),
    },
    {
      key: 'analytics',
      label: (
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <PieChartOutlined /> {translate('analytics')}
        </span>
      ),
      children: (
        <div style={{ padding: 24 }}>
          <Row gutter={[16, 16]}>
            <Col xs={24} lg={12}>
              <Card
                title={
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <DollarOutlined /> {translate('inventory_valuation')}
                  </span>
                }
                style={{ borderRadius: 8, height: '100%' }}
              >
                {inventoryValuation?.summary ? (
                  <>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16, marginBottom: 24 }}>
                      <Statistic title={translate('cost_value')} value={formatCurrency(inventoryValuation.summary.totalCostValue)} />
                      <Statistic title={translate('retail_value')} value={formatCurrency(inventoryValuation.summary.totalRetailValue)} />
                      <Statistic
                        title={translate('potential_profit')}
                        value={formatCurrency(inventoryValuation.summary.potentialProfit)}
                        styles={{ content: { color: '#52c41a' } }}
                      />
                      <Statistic
                        title={translate('margin')}
                        value={`${inventoryValuation.summary.marginPercent ?? 0}%`}
                        styles={{ content: { color: '#1890ff' } }}
                      />
                    </div>
                    <Divider />
                    {valuationByCategory.length > 0 ? (
                      <div style={{ height: 280 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={valuationByCategory}
                              cx="50%"
                              cy="50%"
                              innerRadius={60}
                              outerRadius={100}
                              fill="#8884d8"
                              paddingAngle={2}
                              dataKey="value"
                              nameKey="name"
                              label={({ name, percent }) => `${name} ${((percent || 0) * 100).toFixed(0)}%`}
                            >
                              {valuationByCategory.map((_, i) => (
                                <Cell key={`cell-${i}`} fill={COLORS[i % COLORS.length]} />
                              ))}
                            </Pie>
                            <Tooltip formatter={(value: any) => [formatCurrency(Number(value) || 0), translate('retail_value')]} />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                    ) : (
                      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={translate('no_data')} />
                    )}
                  </>
                ) : (
                  <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={translate('no_data')} />
                )}
              </Card>
            </Col>

            <Col xs={24} lg={12}>
              <Card
                title={
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <CreditCardOutlined /> {translate('payment_methods')}
                  </span>
                }
                style={{ borderRadius: 8, height: '100%' }}
              >
                {breakdownItems.length > 0 ? (
                  <div style={{ maxHeight: 450, overflow: 'auto' }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        marginBottom: 16,
                        paddingBottom: 16,
                        borderBottom: '1px solid #f0f0f0',
                      }}
                    >
                      <span>{translate('total_collected')}</span>
                      <span style={{ fontWeight: 600, fontSize: 18, color: '#52008c' }}>
                        {formatCurrency(paymentBreakdown?.total || 0)}
                      </span>
                    </div>
                    {breakdownItems.map((item: any, index: number) => (
                      <div
                        key={item.method || index}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          padding: '12px 0',
                          borderBottom: index < breakdownItems.length - 1 ? '1px solid #f0f0f0' : 'none',
                        }}
                      >
                        <div
                          style={{
                            width: 12,
                            height: 12,
                            borderRadius: '50%',
                            background: COLORS[index % COLORS.length],
                            marginRight: 12,
                          }}
                        />
                        <div style={{ flex: 1 }}>
                          <div style={{ fontWeight: 500 }}>{item.method}</div>
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            {item.count} {translate('transactions')}
                          </Text>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontWeight: 600 }}>{formatCurrency(item.amount)}</div>
                          <Text type="secondary" style={{ fontSize: 11 }}>
                            {item.percentage}%
                          </Text>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={translate('no_payment_data')} style={{ padding: 32 }} />
                )}
              </Card>
            </Col>
          </Row>

          <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
            <Col xs={24}>
              <Card
                title={
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <TeamOutlined /> {translate('top_customers')}
                  </span>
                }
                style={{ borderRadius: 8 }}
              >
                {topCustomers.length > 0 ? (
                  <div style={{ maxHeight: 350, overflow: 'auto' }}>
                    {topCustomers.map((customer: any, index: number) => (
                      <div
                        key={customer._id || index}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          padding: '12px 0',
                          borderBottom: index < topCustomers.length - 1 ? '1px solid #f0f0f0' : 'none',
                        }}
                      >
                        <div
                          style={{
                            width: 28,
                            height: 28,
                            borderRadius: '50%',
                            background: COLORS[index % COLORS.length],
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#fff',
                            fontWeight: 600,
                            fontSize: 12,
                            marginRight: 12,
                          }}
                        >
                          {index + 1}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {customer.name || translate('unknown_customer')}
                          </div>
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            {customer.email || ''} {customer.phone ? `• ${customer.phone}` : ''}
                          </Text>
                        </div>
                        <div style={{ textAlign: 'right', marginRight: 16 }}>
                          <div style={{ fontWeight: 600, color: '#52008c' }}>{formatCurrency(customer.totalSpent)}</div>
                          <Text type="secondary" style={{ fontSize: 11 }}>
                            {customer.orderCount} {translate('orders')}
                          </Text>
                        </div>
                        <div style={{ textAlign: 'right', minWidth: 100 }}>
                          <Text type="secondary" style={{ fontSize: 11 }}>
                            {customer.lastOrder ? new Date(customer.lastOrder).toLocaleDateString() : '-'}
                          </Text>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={translate('no_customer_data')} style={{ padding: 32 }} />
                )}
              </Card>
            </Col>
          </Row>
        </div>
      ),
    },
    {
      key: 'activity',
      label: (
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <ShoppingCartOutlined /> {translate('recent_activity')}
        </span>
      ),
      children: (
        <div style={{ padding: 24 }}>
          <Row gutter={[16, 16]}>
            <Col xs={24} lg={12}>
              <Card
                title={
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <FileTextOutlined /> {translate('recent_invoices')}
                  </span>
                }
                style={{ borderRadius: 8 }}
              >
                {recentInvoices.length > 0 ? (
                  <div style={{ maxHeight: 500, overflow: 'auto' }}>
                    {recentInvoices.map((invoice: any) => (
                      <div
                        key={invoice._id}
                        onClick={() => invoice._id && navigate(`/invoice/read/${invoice._id}`)}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '12px 4px',
                          borderBottom: '1px solid #f0f0f0',
                          cursor: 'pointer',
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 500 }}>
                            #{invoice.number} - {invoice.client?.name || translate('guest')}
                          </div>
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            {invoice.created ? new Date(invoice.created).toLocaleString() : '-'}
                          </Text>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, textAlign: 'right' }}>
                          <span style={{ fontWeight: 600, color: '#52008c' }}>
                            {formatCurrency(Math.max(0, (Number(invoice.total) || 0) - (Number(invoice.discount) || 0)))}
                          </span>
                          <Tag color={invoice.paymentStatus === 'paid' ? 'green' : invoice.paymentStatus === 'partially' ? 'gold' : 'red'}>
                            {translate(invoice.paymentStatus)}
                          </Tag>
                          <Tag color={invoice.status === 'draft' ? 'default' : invoice.status === 'sent' ? 'blue' : invoice.status === 'cancelled' ? 'red' : 'green'}>
                            {translate(invoice.status)}
                          </Tag>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={translate('no_recent_invoices')} style={{ padding: 32 }} />
                )}
              </Card>
            </Col>

            <Col xs={24} lg={12}>
              <Card
                title={
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <CreditCardOutlined /> {translate('recent_payments')}
                  </span>
                }
                style={{ borderRadius: 8 }}
              >
                {recentPayments.length > 0 ? (
                  <div style={{ maxHeight: 500, overflow: 'auto' }}>
                    {recentPayments.map((payment: any) => (
                      <div
                        key={payment._id}
                        onClick={() => payment._id && navigate(`/payment/read/${payment._id}`)}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '12px 4px',
                          borderBottom: '1px solid #f0f0f0',
                          cursor: 'pointer',
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 500 }}>
                            #{payment.number} - {payment.client?.name || translate('guest')}
                          </div>
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            {payment.created ? new Date(payment.created).toLocaleString() : '-'}
                          </Text>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, textAlign: 'right' }}>
                          <span style={{ fontWeight: 600, color: '#52c41a' }}>{formatCurrency(payment.amount)}</span>
                          <Tag color="blue">{payment.paymentMode?.name || '-'}</Tag>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={translate('no_recent_payments')} style={{ padding: 32 }} />
                )}
              </Card>
            </Col>
          </Row>
        </div>
      ),
    },
  ];

  return (
    <div className="dashboard-page" style={{ padding: 24, background: '#f5f5f5', minHeight: '100vh' }}>
      <div style={{ marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <Title level={2} style={{ margin: 0 }}>{translate('dashboard')}</Title>
          <Text type="secondary">{translate('dashboard_subtitle')}</Text>
        </div>
        <Button type="primary" icon={<SyncOutlined />} onClick={fetchDashboardData} loading={loading}>
          {translate('refresh')}
        </Button>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        {stats.map((stat, index) => (
          <Col key={index} xs={24} sm={12} lg={8} xl={6}>
            <Card
              style={{ borderRadius: 12, boxShadow: '0 2px 8px rgba(0,0,0,0.06)', height: '100%' }}
              extra={<span style={{ fontSize: 22 }}>{stat.icon}</span>}
            >
              <Statistic
                title={stat.title}
                value={stat.value}
                styles={{ content: { fontSize: 22, fontWeight: 600 } }}
                prefix={
                  stat.change ? (
                    <span style={{ color: stat.changeColor, display: 'inline-flex', alignItems: 'center', gap: 4, marginRight: 8, fontSize: 13 }}>
                      {stat.changeIcon} {stat.change}
                    </span>
                  ) : undefined
                }
              />
              {stat.subTitle && (
                <Text type="secondary" style={{ display: 'block', marginTop: 8, fontSize: 12 }}>
                  {stat.subTitle}
                </Text>
              )}
            </Card>
          </Col>
        ))}
      </Row>

      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        animated={true}
        items={tabItems}
        style={{ background: '#fff', borderRadius: 12, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}
      />
    </div>
  );
};

export default Dashboard;