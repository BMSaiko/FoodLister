import React from 'react';
import SkeletonStatus from '@/components/skeletons/SkeletonStatus';

const DEFAULT_TITLE_CLASS = 'text-2xl font-bold text-foreground';
const DEFAULT_INPUT_CLASS =
  'w-full max-w-sm px-4 py-2 rounded-lg border text-sm mb-4 bg-[var(--card-bg)] border-white/10 text-foreground placeholder:text-foreground-muted';
const DEFAULT_CARD_CLASS = 'rounded-xl border border-white/10 bg-card overflow-x-auto';
const DEFAULT_TH_CLASS = 'p-3';
const DEFAULT_TR_CLASS = 'text-left text-foreground-muted border-b border-white/10';
const DEFAULT_TD_CLASS = 'p-3';

const CELL_WIDTHS = ['w-2/3', 'w-1/2', 'w-20', 'w-24', 'w-16', 'w-28', 'w-1/3'];

interface AdminListChromeProps {
  title: string;
  searchPlaceholder?: string;
  searchValue?: string;
  titleClassName?: string;
  inputClassName?: string;
  cardClassName?: string;
  headerInline?: boolean;
  children: React.ReactNode;
}

function AdminListChrome({
  title,
  searchPlaceholder,
  searchValue,
  titleClassName = DEFAULT_TITLE_CLASS,
  inputClassName = DEFAULT_INPUT_CLASS,
  cardClassName = DEFAULT_CARD_CLASS,
  headerInline = false,
  children,
}: AdminListChromeProps) {
  const search =
    searchPlaceholder === undefined ? null : (
      <input
        type="text"
        placeholder={searchPlaceholder}
        defaultValue={searchValue}
        readOnly
        tabIndex={-1}
        className={inputClassName}
      />
    );

  return (
    <div className="space-y-6">
      {headerInline ? (
        <div className="flex items-center justify-between">
          <h1 className={titleClassName}>{title}</h1>
          {search}
        </div>
      ) : (
        <>
          <h1 className={titleClassName}>{title}</h1>
          {search}
        </>
      )}
      <div className={cardClassName}>{children}</div>
    </div>
  );
}

interface AdminTableSkeletonProps extends Omit<AdminListChromeProps, 'children'> {
  columns: string[];
  rows?: number;
  thClassName?: string;
  trClassName?: string;
  tdClassName?: string;
  statusText?: string;
}

export function AdminTableSkeleton({
  title,
  searchPlaceholder,
  titleClassName,
  inputClassName,
  cardClassName,
  headerInline,
  columns,
  rows = 5,
  thClassName = DEFAULT_TH_CLASS,
  trClassName = DEFAULT_TR_CLASS,
  tdClassName = DEFAULT_TD_CLASS,
  statusText,
}: AdminTableSkeletonProps) {
  return (
    <SkeletonStatus text={statusText ?? `A carregar ${title.toLowerCase()}...`}>
      <AdminListChrome
        title={title}
        searchPlaceholder={searchPlaceholder}
        titleClassName={titleClassName}
        inputClassName={inputClassName}
        cardClassName={cardClassName}
        headerInline={headerInline}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className={trClassName}>
                {columns.map((column) => (
                  <th key={column} className={thClassName}>
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: rows }).map((_, rowIndex) => (
                <tr key={rowIndex} className="border-b border-white/5">
                  {columns.map((_, columnIndex) => (
                    <td key={columnIndex} className={tdClassName}>
                      <div
                        className={`h-4 rounded bg-white/[0.06] animate-pulse ${CELL_WIDTHS[columnIndex % CELL_WIDTHS.length]}`}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </AdminListChrome>
    </SkeletonStatus>
  );
}

interface AdminCardsSkeletonProps extends Omit<AdminListChromeProps, 'children'> {
  cards?: number;
  gridClassName?: string;
  statusText?: string;
}

export function AdminCardsSkeleton({
  title,
  searchPlaceholder,
  titleClassName,
  inputClassName,
  cardClassName = 'rounded-xl border border-white/10 bg-card',
  headerInline,
  cards = 6,
  gridClassName = 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4',
  statusText,
}: AdminCardsSkeletonProps) {
  return (
    <SkeletonStatus text={statusText ?? `A carregar ${title.toLowerCase()}...`}>
      <AdminListChrome
        title={title}
        searchPlaceholder={searchPlaceholder}
        titleClassName={titleClassName}
        inputClassName={inputClassName}
        cardClassName={cardClassName}
        headerInline={headerInline}
      >
        <div className={gridClassName}>
          {Array.from({ length: cards }).map((_, index) => (
            <div
              key={index}
              className="rounded-xl overflow-hidden border border-white/[0.08] animate-pulse"
            >
              <div className="w-full h-40 bg-white/[0.06]" />
              <div className="p-4 flex flex-col gap-2">
                <div className="h-5 rounded bg-white/[0.06] w-2/3" />
                <div className="h-4 rounded bg-white/[0.06] w-1/2" />
                <div className="h-4 rounded bg-white/[0.06] w-24" />
              </div>
            </div>
          ))}
        </div>
      </AdminListChrome>
    </SkeletonStatus>
  );
}

interface AdminRowsSkeletonProps extends Omit<AdminListChromeProps, 'children'> {
  rows?: number;
  withImage?: boolean;
  divided?: boolean;
  statusText?: string;
}

export function AdminRowsSkeleton({
  title,
  searchPlaceholder,
  titleClassName,
  inputClassName,
  cardClassName = 'rounded-xl border border-white/10 bg-card',
  headerInline,
  rows = 4,
  withImage = false,
  divided = false,
  statusText,
}: AdminRowsSkeletonProps) {
  const row = (
    <>
      {withImage && (
        <div className="w-16 h-16 rounded-lg bg-white/[0.06] flex-shrink-0 animate-pulse" />
      )}
      <div className="flex-1 min-w-0 space-y-2">
        <div className="h-4 rounded bg-white/[0.06] w-1/3 animate-pulse" />
        <div className="h-3 rounded bg-white/[0.06] w-2/3 animate-pulse" />
        <div className="h-3 rounded bg-white/[0.06] w-full animate-pulse" />
      </div>
      {withImage ? (
        <div className="flex-shrink-0 flex flex-col items-end gap-2">
          <div className="h-6 w-16 rounded bg-white/[0.06] animate-pulse" />
          <div className="h-6 w-16 rounded bg-white/[0.06] animate-pulse" />
        </div>
      ) : (
        <div className="flex gap-2 flex-shrink-0">
          <div className="h-7 w-20 rounded-lg bg-white/[0.06] animate-pulse" />
          <div className="h-7 w-20 rounded-lg bg-white/[0.06] animate-pulse" />
        </div>
      )}
    </>
  );

  return (
    <SkeletonStatus text={statusText ?? `A carregar ${title.toLowerCase()}...`}>
      <AdminListChrome
        title={title}
        searchPlaceholder={searchPlaceholder}
        titleClassName={titleClassName}
        inputClassName={inputClassName}
        cardClassName={cardClassName}
        headerInline={headerInline}
      >
        {divided ? (
          <div className="divide-y divide-white/5">
            {Array.from({ length: rows }).map((_, index) => (
              <div key={index} className="p-4 flex items-start justify-between gap-4">
                {row}
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {Array.from({ length: rows }).map((_, index) => (
              <div
                key={index}
                className="flex items-start gap-4 p-4 rounded-xl border border-white/[0.08] bg-[#0a0a0a]"
              >
                {row}
              </div>
            ))}
          </div>
        )}
      </AdminListChrome>
    </SkeletonStatus>
  );
}