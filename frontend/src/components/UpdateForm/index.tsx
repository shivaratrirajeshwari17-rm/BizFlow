import { useEffect } from 'react';
import dayjs from 'dayjs';

import { useDispatch, useSelector } from 'react-redux';
import { crud } from '@/redux/crud/actions';
import { useCrudContext } from '@/context/crud';
import { selectUpdatedItem } from '@/redux/crud/selectors';

import useLanguage from '@/locale/useLanguage';

import { Button, Form } from 'antd';
import Loading from '@/components/Loading';

export default function UpdateForm({ config, formElements, withUpload = false }: any) {
  let { entity } = config;
  const translate = useLanguage();
  const dispatch: any = useDispatch();
  const { current, isLoading, isSuccess }: any = useSelector(selectUpdatedItem);

  const { state, crudContextAction } = useCrudContext();
  const { panel, collapsedBox, readBox } = crudContextAction;

  const showCurrentRecord = () => {
    readBox.open();
  };

  const [form] = Form.useForm();

  const onSubmit = (fieldsValue: any) => {
    if (isLoading || !current?._id) return;
    const id = current._id;
    const payload: Record<string, any> = { ...fieldsValue };

    if (payload.file && withUpload) {
      payload.file = Array.isArray(payload.file)
        ? payload.file[0]?.originFileObj
        : payload.file;
    }

    for (const dateKey of ['birthday', 'date', 'expiredDate']) {
      if (payload[dateKey] && dayjs.isDayjs(payload[dateKey])) {
        payload[dateKey] = payload[dateKey].format('YYYY-MM-DDTHH:mm:ss.SSSZ');
      }
    }

    dispatch(crud.update({ entity, id, jsonData: payload, withUpload }));
  };

  useEffect(() => {
    if (current) {
      let newValues = { ...current };
      for (const dateKey of ['birthday', 'date', 'expiredDate', 'created', 'updated']) {
        if (newValues[dateKey]) {
          newValues[dateKey] = dayjs(newValues[dateKey]);
        }
      }
      form.resetFields();
      form.setFieldsValue(newValues);
    }
  }, [current]);

  useEffect(() => {
    if (isSuccess) {
      readBox.open();
      collapsedBox.open();
      panel.open();
      form.resetFields();
      dispatch(crud.resetAction({ actionType: 'update' }));
      dispatch(crud.list({ entity }));
    }
  }, [isSuccess]);

  const { isEditBoxOpen } = state;

  const show = isEditBoxOpen ? { display: 'block', opacity: 1 } : { display: 'none', opacity: 0 };
  return (
    <div style={show}>
      <Loading isLoading={isLoading}>
        <Form form={form} layout="vertical" onFinish={onSubmit}>
          {formElements}
          <Form.Item
            style={{
              display: 'inline-block',
              paddingRight: '5px',
            }}
          >
            <Button type="primary" htmlType="submit" loading={isLoading} disabled={isLoading}>
              {translate('Save')}
            </Button>
          </Form.Item>
          <Form.Item
            style={{
              display: 'inline-block',
              paddingLeft: '5px',
            }}
          >
            <Button onClick={showCurrentRecord}>{translate('Cancel')}</Button>
          </Form.Item>
        </Form>
      </Loading>
    </div>
  );
}
