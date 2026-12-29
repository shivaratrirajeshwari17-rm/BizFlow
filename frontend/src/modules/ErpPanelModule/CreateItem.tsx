import { useState, useEffect } from 'react';

import { Button, Tag, Form, Divider } from 'antd';
import PageHeader from '@/components/PageHeader';

import { useSelector, useDispatch } from 'react-redux';

import useLanguage from '@/locale/useLanguage';

import { settingsAction } from '@/redux/settings/actions';
import { erp } from '@/redux/erp/actions';
import { selectCreatedItem } from '@/redux/erp/selectors';

import calculate from '@/utils/calculate';
import { generate as uniqueId } from 'shortid';

import Loading from '@/components/Loading';
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  CloseCircleOutlined,
  PlusOutlined,
} from '@ant-design/icons';

import { useNavigate } from 'react-router-dom';

function SaveForm({ form, isLoading }: any) {
  const translate = useLanguage();
  const handelClick = () => {
    if (!isLoading) form.submit();
  };

  return (
    <Button onClick={handelClick} type="primary" icon={<PlusOutlined />} loading={isLoading} disabled={isLoading}>
      {translate('Save')}
    </Button>
  );
}

export default function CreateItem({ config, CreateForm }: any) {
  const translate = useLanguage();
  const dispatch: any = useDispatch();
  const navigate = useNavigate();

  useEffect(() => {
    dispatch(settingsAction.list({ entity: 'setting' }));
  }, []);
  let { entity } = config;

  const { isLoading, isSuccess, result }: any = useSelector(selectCreatedItem);
  const [form] = Form.useForm();
  const [subTotal, setSubTotal]: any = useState(0);
  const [offerSubTotal, setOfferSubTotal]: any = useState(0);
  const recalcSubTotal = (values?: any) => {
    const items = values ? values['items'] : form.getFieldValue('items');
    let nextSubTotal = 0;
    let nextOfferSubTotal = 0;

    if (Array.isArray(items)) {
      items.forEach((item: any) => {
        if (item) {
          if (item.offerPrice && item.quantity) {
            const offerTotal = calculate.multiply(item['quantity'], item['offerPrice']);
            nextOfferSubTotal = calculate.add(nextOfferSubTotal, offerTotal);
          }
          if (item.quantity && item.price) {
            const total = calculate.multiply(item['quantity'], item['price']);
            nextSubTotal = calculate.add(nextSubTotal, total);
          }
        }
      });
    }
    setSubTotal(nextSubTotal);
    setOfferSubTotal(nextOfferSubTotal);
  };

  const handelValuesChange = (_changedValues: any, values: any) => {
    recalcSubTotal(values);
  };

  useEffect(() => {
    if (isSuccess && result?._id) {
      form.resetFields();
      dispatch(erp.resetAction({ actionType: 'create' }));
      setSubTotal(0);
      setOfferSubTotal(0);
      navigate(`/${entity.toLowerCase()}/read/${result._id}`);
    }
    return () => {};
  }, [isSuccess, result]);

  const onSubmit = (fieldsValue: any) => {
    let payload = { ...fieldsValue };
    if (Array.isArray(payload.items)) {
      payload.items = payload.items
        .filter(Boolean)
        .map((item: any) => ({
          ...item,
          total: calculate.multiply(item.quantity || 0, item.price || 0),
        }));
    }
    dispatch(erp.create({ entity, jsonData: payload }));
  };

  return (
    <>
      <PageHeader
        onBack={() => {
          navigate(`/${entity.toLowerCase()}`);
        }}
        backIcon={<ArrowLeftOutlined />}
        title={translate('New')}
        ghost={false}
        tags={<Tag>{translate('Draft')}</Tag>}
        // subTitle="This is create page"
        extra={[
          <Button
            key="cancel"
            onClick={() => navigate(`/${entity.toLowerCase()}`)}
            icon={<CloseCircleOutlined />}
          >
            {translate('Cancel')}
          </Button>,
          <SaveForm form={form} isLoading={isLoading} key="save" />,
        ]}
        style={{
          padding: '20px 0px',
        }}
      ></PageHeader>
      <Divider dashed />
      <Loading isLoading={isLoading}>
        <Form form={form} layout="vertical" onFinish={onSubmit} onValuesChange={handelValuesChange}>
          <CreateForm
            subTotal={subTotal}
            offerTotal={offerSubTotal}
            form={form}
            onItemsChange={() => recalcSubTotal()}
          />
        </Form>
      </Loading>
    </>
  );
}
