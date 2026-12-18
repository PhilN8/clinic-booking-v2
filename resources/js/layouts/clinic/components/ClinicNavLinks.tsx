import { Link } from '@inertiajs/react';

import { isActivePath, navLinkBaseClassName, type NavItem } from '../nav';

interface ClinicNavLinksProps {
    items: NavItem[];
    pathname: string;
    onNavigate?: () => void;
}

export function ClinicNavLinks({ items, pathname, onNavigate }: ClinicNavLinksProps) {
    return (
        <>
            {items.map((item) => {
                const active = isActivePath(pathname, item.href);
                const className = `${navLinkBaseClassName} ${
                    active ? 'bg-sky-50 text-sky-800' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`;
                if (item.external) {
                    return (
                        <a
                            key={item.href}
                            href={item.href}
                            aria-current={active ? 'page' : undefined}
                            onClick={onNavigate}
                            className={className}
                        >
                            {item.label}
                        </a>
                    );
                }
                return (
                    <Link
                        key={item.href}
                        href={item.href}
                        aria-current={active ? 'page' : undefined}
                        onClick={onNavigate}
                        className={className}
                    >
                        {item.label}
                    </Link>
                );
            })}
        </>
    );
}
