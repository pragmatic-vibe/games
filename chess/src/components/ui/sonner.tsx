'use client';

import { Toaster as Sonner, type ToasterProps } from 'sonner';

export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      theme="light"
      position="top-center"
      richColors
      closeButton
      toastOptions={{
        classNames: {
          toast: '!rounded-2xl !border !border-[#ded5c3] !font-sans !shadow-xl',
          title: '!font-bold',
          description: '!text-[#7b7365] !font-medium',
        },
      }}
      {...props}
    />
  );
}
