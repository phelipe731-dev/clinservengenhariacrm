"use client";

import type { ReactNode } from "react";

import { Modal } from "./modal";

export function FormModal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  maxWidthClassName,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  maxWidthClassName?: string;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      footer={footer}
      maxWidthClassName={maxWidthClassName}
    >
      {children}
    </Modal>
  );
}
