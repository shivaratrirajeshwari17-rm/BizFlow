import { useEffect, useState } from 'react';
import { Modal } from 'antd';

import { useDispatch, useSelector } from 'react-redux';
import { crud } from '@/redux/crud/actions';
import { useCrudContext } from '@/context/crud';
import { useAppContext } from '@/context/appContext';
import { selectDeletedItem } from '@/redux/crud/selectors';
import { valueByString } from '@/utils/helpers';

import useLanguage from '@/locale/useLanguage';

export default function DeleteModal({ config }: any) {
  const translate = useLanguage();
  let {
    entity,
    deleteModalLabels,
    deleteMessage = translate('are_you_sure_you_want_to_delete'),
    modalTitle = translate('delete_confirmation'),
  } = config;
  const dispatch: any = useDispatch();
  const { current, isLoading, isSuccess }: any = useSelector(selectDeletedItem);
  const { state, crudContextAction } = useCrudContext();
  const { appContextAction } = useAppContext();
  const { panel, readBox } = crudContextAction;
  const { navMenu } = appContextAction;
  const { isModalOpen } = state;
  const { modal } = crudContextAction;
  const [displayItem, setDisplayItem]: any = useState('');

  useEffect(() => {
    if (isSuccess) {
      modal.close();
      readBox.close();
      panel.close();
      navMenu.collapse();
      dispatch(crud.resetAction({ actionType: 'delete' }));
      dispatch(crud.list({ entity }));
    }
    if (current) {
      const labels = deleteModalLabels.map((x: any) => valueByString(current, x)).filter(Boolean).join(' ');
      setDisplayItem(labels);
    }
  }, [isSuccess, current]);

  const handleOk = () => {
    if (!current?._id || isLoading) return;
    dispatch(crud.delete({ entity, id: current._id }));
  };
  const handleCancel = () => {
    if (!isLoading) modal.close();
  };
  return (
    <Modal
      title={modalTitle}
      open={isModalOpen}
      onOk={handleOk}
      onCancel={handleCancel}
      confirmLoading={isLoading}
    >
      <p>
        {deleteMessage}
        {displayItem}
      </p>
    </Modal>
  );
}
