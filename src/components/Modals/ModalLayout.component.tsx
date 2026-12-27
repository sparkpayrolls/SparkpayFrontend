import { LookIcon } from '@/components/Icon/look-icon.component';
import { Drawer } from 'antd';
import { useModal } from '@ebay/nice-modal-react';
import { IModalLayout } from '../types';

export const ModalLayout = (props: IModalLayout) => {
  const modal = useModal();

  return (
    <Drawer
      visible={modal.visible}
      onClose={modal.hide}
      destroyOnClose
      placement="right"
      className={`modal-layout ${props.className}`}
      maskStyle={{
        background: 'var(--overlay)',
      }}
    >
      <div className="modal-layout__content">
        <div className="modal-layout__title-section">
          <p className="modal-layout__title-text">{props.title}</p>
          <button
            className="modal-layout__close-btn"
            aria-label="Close"
            type="button"
            onClick={modal.hide}
          >
            <CloseModalSVG />
          </button>
        </div>

        <div className="modal-layout__body-section">
          {
            // @ts-ignore
            !!props.children && props.children(modal)
          }
        </div>
      </div>
    </Drawer>
  );
};

const CloseModalSVG = () => (
  <LookIcon
    name="x"
    size={20}
  />
);
