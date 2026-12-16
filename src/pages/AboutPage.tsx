import { useState, useEffect, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { usePageTitle } from '@hooks/usePageTitle';
import pkg from '../../package.json';
import publicService from '@services/public.service';
import { APP_NAME } from '@/config';
import InfoBox from '@ui/InfoBox';
import { SkeletonBox } from '@ui/Skeleton';

interface PackageMeta {
    name?: string;
    codename?: string;
    version?: string;
}

interface ServiceStatus {
    value: string;
    enabled?: boolean;
}

interface BackendServices {
    database?: ServiceStatus;
    redis?: ServiceStatus;
    elasticsearch?: ServiceStatus;
    microservice?: ServiceStatus;
}

interface SystemInfoPayload {
    name?: string;
    app_version?: string;
    codename?: string;
    laravel_version?: string;
    php_version?: string;
    services?: BackendServices;
}

interface SystemInfoResponse {
    about?: SystemInfoPayload;
}

interface BackendInfoState {
    name: string;
    version: string;
    codename: string;
    laravel: string;
    php: string;
    services: BackendServices;
}

interface InfoRowProps {
    label: string;
    children: ReactNode;
}

interface StatusRowProps {
    label: string;
    service?: ServiceStatus;
}

const packageMeta = pkg as PackageMeta;

const formatVersionType = (version: string | undefined, t: TFunction): string => {
    if (!version || version === 'N/A') return 'N/A';
    const lower = version.toLowerCase();
    let type = t('about.ver_stable');

    if (lower.includes('-alpha') || lower.includes('alpha')) type = t('about.ver_alpha');
    else if (lower.includes('-beta') || lower.includes('beta')) type = t('about.ver_beta');
    else if (lower.includes('-rc') || lower.includes('rc')) type = t('about.ver_rc');
    else if (lower.includes('-preview') || lower.includes('preview')) type = t('about.ver_preview');
    else if (lower.includes('-experimental') || lower.includes('experimental')) {
        type = t('about.ver_experimental');
    }

    return `v${version} (${type})`;
};

const InfoRow = ({ label, children }: InfoRowProps) => (
    <tr className="hover:bg-bg-hover transition-colors">
        <th className="border border-border p-[6px_10px] bg-[rgba(128,128,128,0.05)] text-left font-bold text-text-muted w-[35%] max-md:w-[45%]">
            {label}
        </th>
        <td className="border border-border p-[6px_10px] text-text-main font-mono text-[10px] overflow-visible relative">
            {children}
        </td>
    </tr>
);

const StatusRow = ({ label, service }: StatusRowProps) => {
    const { value, enabled } = service || {};
    return (
        <InfoRow label={label}>
            {enabled !== undefined ? (
                <div className="flex items-center gap-[6px]">
                    <div
                        className={`w-[8px] h-[8px] flex-shrink-0 ${enabled ? 'bg-[#4bb34b]' : 'bg-[#ff3347]'}`}
                        style={{ boxShadow: 'inset 1px 1px 2px rgba(0,0,0,0.4)' }}
                    />
                    {value}
                </div>
            ) : (
                value
            )}
        </InfoRow>
    );
};

export default function AboutPage() {
    const { t } = useTranslation();
    usePageTitle(t('about.title'));

    const [backendInfo, setBackendInfo] = useState<BackendInfoState | null>(null);

    const skeletonCell = <SkeletonBox width={110} height={10} />;

    const renderStatusCell = (service?: ServiceStatus) => {
    if (!backendInfo) return skeletonCell;
    const { value, enabled } = service || { value: t('common.na') };
    if (enabled === undefined) return value;
    return (
        <div className="flex items-center gap-[6px]">
            <div
                className={`w-[8px] h-[8px] flex-shrink-0 ${enabled ? 'bg-[#4bb34b]' : 'bg-[#ff3347]'}`}
                style={{ boxShadow: 'inset 1px 1px 2px rgba(0,0,0,0.4)' }}
            />
            {value}
        </div>
    );
};

    useEffect(() => {
        const fetchBackendInfo = async () => {
            try {
                const res = (await publicService.getSystemInfo()) as SystemInfoResponse;
                const info = res?.about;

                setBackendInfo({
                    name: info?.name || t('common.na'),
                    version: info?.app_version || t('common.na'),
                    codename: info?.codename || t('common.na'),
                    laravel: info?.laravel_version || t('common.na'),
                    php: info?.php_version || t('common.na'),
                    services: info?.services || {},
                });
            } catch {
                setBackendInfo({
                    name: t('common.na'),
                    version: t('common.na'),
                    codename: t('common.na'),
                    laravel: t('common.na'),
                    php: t('common.na'),
                    services: {},
                });
            }
        };

        fetchBackendInfo();
    }, [t]);

    return (
        <div className="w-full max-w-[800px] mx-auto box-border p-[20px] bg-bg-page border border-border font-tahoma text-[11px] text-text-main max-md:p-[10px]">
            <h1 className="bg-theme-header-bg text-theme-link text-[11px] font-bold p-[8px_10px] -mt-[20px] -mx-[20px] mb-[15px] border-b border-border max-md:-mt-[10px] max-md:-mx-[10px]">
                {t('about.title')}
            </h1>

            <div className="mb-[25px] bg-[rgba(128,128,128,0.05)] border-l-[3px] border-theme-link p-[12px] text-text-main">
                <p className="m-0 mb-[10px] leading-[1.5]">
                    {t('about.description_p1', { name: APP_NAME })}
                </p>
                <p className="m-0 mb-[10px] leading-[1.5]">{t('about.description_p2')}</p>
                <p className="m-0 mb-[10px] leading-[1.5]">{t('about.description_p3')}</p>
                <p className="m-0 leading-[1.5] font-bold text-text-muted">
                    {t('about.description_p4')}
                </p>
            </div>

            {/* --- ФРОНТЕНД БЛОК --- */}
            <div className="mb-[30px]">
                <h2 className="m-0 mb-[10px] text-[13px] font-bold text-theme-link border-b border-border pb-[4px]">
                    {t('about.section_frontend')}
                </h2>

                <table className="w-full border-collapse border border-border text-[11px] mb-[15px]">
                    <tbody>
                        <InfoRow label={t('about.name')}>{packageMeta.name || t('common.na')}</InfoRow>

                        <InfoRow label={t('about.codename')}>
                            <div className="group relative inline-block cursor-help border-b border-dashed border-text-muted">
                                {packageMeta.codename || t('common.na')}

                                <div className="absolute left-0 bottom-full mb-[5px] hidden group-hover:block w-[280px] z-[50]">
                                    <InfoBox
                                        title={t('easter_eggs.frontend_title')}
                                        text={t('easter_eggs.frontend_info')}
                                    />
                                </div>
                            </div>
                        </InfoRow>

                        <InfoRow label={t('about.version')}>
                            {formatVersionType(packageMeta.version, t)}
                        </InfoRow>
                    </tbody>
                </table>
            </div>

            {/* --- БЕКЕНД БЛОК --- */}
            <div>
                <h2 className="m-0 mb-[10px] text-[13px] font-bold text-theme-link border-b border-border pb-[4px]">
                    {t('about.section_backend')}
                </h2>

                <table className="w-full border-collapse border border-border text-[11px] mb-[15px]">
                    <tbody>
                        <InfoRow label={t('about.name')}>{backendInfo ? backendInfo.name : skeletonCell}</InfoRow>

                        <InfoRow label={t('about.codename')}>
                            <div className="group relative inline-block cursor-help border-b border-dashed border-text-muted">
                                {backendInfo ? backendInfo.codename : skeletonCell}

                                <div className="absolute left-0 bottom-full mb-[5px] hidden group-hover:block w-[280px] z-[50]">
                                    <InfoBox
                                        title={t('easter_eggs.backend_title')}
                                        text={t('easter_eggs.backend_info')}
                                    />
                                </div>
                            </div>
                        </InfoRow>

                        <InfoRow label={t('about.version')}>{backendInfo ? formatVersionType(backendInfo.version, t) : skeletonCell}</InfoRow>
                        <InfoRow label={t('about.framework')}>{backendInfo ? `Laravel ${backendInfo.laravel}` : skeletonCell}</InfoRow>
                        <InfoRow label={t('about.php_version')}>{backendInfo ? backendInfo.php : skeletonCell}</InfoRow>

                        <InfoRow label={t('about.system_db')}>{renderStatusCell(backendInfo?.services.database)}</InfoRow>
                        <InfoRow label={t('about.system_redis')}>{renderStatusCell(backendInfo?.services.redis)}</InfoRow>
                        <InfoRow label={t('about.system_feed_filter')}>{renderStatusCell(backendInfo?.services.elasticsearch)}</InfoRow>

                        <InfoRow label={t('about.system_microservice')}>
                            {!backendInfo ? (
                                skeletonCell
                            ) : backendInfo.services.microservice?.enabled !== undefined ? (
                                <div className="flex items-center gap-[6px]">
                                    <div
                                        className={`w-[8px] h-[8px] flex-shrink-0 ${backendInfo.services.microservice.enabled ? 'bg-[#4bb34b]' : 'bg-[#ff3347]'}`}
                                        style={{ boxShadow: 'inset 1px 1px 2px rgba(0,0,0,0.4)' }}
                                    />

                                    <div className="group relative inline-block cursor-help border-b border-dashed border-text-muted">
                                        {backendInfo.services.microservice.value}

                                        <div className="absolute left-0 bottom-full mb-[5px] hidden group-hover:block w-[280px] z-[50]">
                                            <InfoBox
                                                title={t('easter_eggs.dottore_title')}
                                                text={t('easter_eggs.info_dottore')}
                                            />
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                backendInfo.services.microservice?.value || t('common.na')
                            )}
                        </InfoRow>
                    </tbody>
                </table>
            </div>
        </div>
    );
}