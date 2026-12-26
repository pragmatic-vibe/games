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
          toast: '!rounded-2xl !border-2 !border-[#f0d9ad] !font-sans !shadow-xl',
          title: '!font-extrabold',
          description: '!text-[#7a5a41] !font-medium',
        },
      }}
      {...props}
    />
  );
}
