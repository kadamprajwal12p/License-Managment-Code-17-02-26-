import React from 'react';

interface PageLayoutProps {
  children: React.ReactNode;
  maxWidth?: 'full' | 'screen-2xl' | 'screen-xl';
}

function PageLayout({ children, maxWidth = 'full' }: PageLayoutProps) {
  const maxWidthClass = maxWidth === 'full'
    ? 'max-w-full'
    : maxWidth === 'screen-xl'
      ? 'max-w-screen-xl'
      : 'max-w-screen-2xl';

  return (
    <div className={`w-full ${maxWidthClass} mx-auto px-0.5 sm:px-2 lg:px-4 xl:px-4 py-4 sm:py-6`}>
      {children}
    </div>
  );
}

export default PageLayout;
