'use client';

import { Toaster as Sonner, type ToasterProps } from 'sonner';

export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      theme="dark"
      position="top-center"
      richColors
      closeButton
      toastOptions={{
        classNames: {
          toast: '!rounded-2xl !border-2 !border-[#3b4482] !font-sans !shadow-xl',
          title: '!font-extrabold',
          description: '!text-[#b9bce0] !font-medium',
        },
      }}
      {...props}
    />
  );
}
