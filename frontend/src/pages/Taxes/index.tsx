import React from 'react';
import { useDispatch } from 'react-redux';

import useLanguage from '@/locale/useLanguage';

import { Switch } from 'antd';
import { CloseOutlined, CheckOutlined } from '@ant-design/icons';
import CrudModule from '@/modules/CrudModule/CrudModule';
import TaxForm from '@/forms/TaxForm';
import { crud } from '@/redux/crud/actions';

export default function Taxes() {
  const translate = useLanguage();
  const dispatch: any = useDispatch();
  const entity = 'taxes';
  const searchConfig = {
    displayLabels: ['taxName'],
    searchFields: 'taxName',
    outputValue: '_id',
  };

  const deleteModalLabels = ['taxName'];

  const handleToggle = async (record: any, field: 'isDefault' | 'enabled', checked: boolean) => {
    await dispatch(
      crud.update({
        entity,
        id: record._id,
        jsonData: { [field]: checked },
      })
    );
    dispatch(crud.list({ entity }));
  };

  const readColumns = [
    {
      title: translate('Name'),
      dataIndex: 'taxName',
    },
    {
      title: translate('Value'),
      dataIndex: 'taxValue',
    },
    {
      title: translate('Default'),
      dataIndex: 'isDefault',
    },
    {
      title: translate('enabled'),
      dataIndex: 'enabled',
    },
  ];
  const dataTableColumns = [
    {
      title: translate('Name'),
      dataIndex: 'taxName',
    },
    {
      title: translate('Value'),
      dataIndex: 'taxValue',
      render: (_: any, record: any) => {
        return <>{record.taxValue + '%'}</>;
      },
    },
    {
      title: translate('Default'),
      dataIndex: 'isDefault',
      key: 'isDefault',
      onCell: (record: any, rowIndex: any) => {
        return {
          props: {
            style: {
              width: '60px',
            },
          },
        };
      },
      render: (_: any, record: any) => {
        return (
          <Switch
            checked={record.isDefault}
            checkedChildren={<CheckOutlined />}
            unCheckedChildren={<CloseOutlined />}
            onChange={(checked: boolean) => handleToggle(record, 'isDefault', checked)}
          />
        );
      },
    },
    {
      title: translate('enabled'),
      dataIndex: 'enabled',
      key: 'enabled',
      onCell: (record: any, rowIndex: any) => {
        return {
          props: {
            style: {
              width: '60px',
            },
          },
        };
      },
      render: (_: any, record: any) => {
        return (
          <Switch
            checked={record.enabled}
            checkedChildren={<CheckOutlined />}
            unCheckedChildren={<CloseOutlined />}
            onChange={(checked: boolean) => handleToggle(record, 'enabled', checked)}
          />
        );
      },
    },
  ];

  const Labels = {
    PANEL_TITLE: translate('taxes'),
    DATATABLE_TITLE: translate('taxes_list'),
    ADD_NEW_ENTITY: translate('add_new_tax'),
    ENTITY_NAME: translate('taxes'),
  };

  const configPage = {
    entity,
    ...Labels,
  };
  const config = {
    ...configPage,
    readColumns,
    dataTableColumns,
    searchConfig,
    deleteModalLabels,
  };
  return (
    <CrudModule
      createForm={<TaxForm />}
      updateForm={<TaxForm isUpdateForm={true} />}
      config={config}
    />
  );
}
