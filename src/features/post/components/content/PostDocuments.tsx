import { memo } from 'react';
import { formatFileSize } from '@utils/upload';
import FileTypeIcon from '@ui/FileTypeIcon';

export interface PostDocumentItem {
    id?: number | string;
    url?: string;
    file_url?: string;
    file_name?: string;
    original_name?: string;
    file_size?: number;
}

export interface PostDocumentsProps {
    documents?: PostDocumentItem[];
}

const PostDocuments = ({ documents = [] }: PostDocumentsProps) => {
    if (!documents || documents.length === 0) return null;

    return (
        <div className="flex flex-col">
            {documents.map((doc) => {
                const displayName = doc.original_name || doc.file_name || 'file';
                const fileSize = doc.file_size ?? 0;

                return (
                    <a
                        key={doc.id || doc.url}
                        href={doc.url || doc.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center py-[4px] px-[2px] no-underline group hover:bg-[rgba(128,128,128,0.05)] transition-colors"
                        download={displayName}
                    >
                        <div className="w-[24px] h-[24px] mr-[8px] flex shrink-0 items-center justify-center opacity-90 group-hover:opacity-100 transition-opacity">
                            <FileTypeIcon fileName={displayName} size={24} />
                        </div>
                        <div className="flex flex-col min-w-0 flex-1">
                            <span
                                className="text-[11px] font-bold text-theme-link truncate group-hover:underline"
                                title={displayName}
                            >
                                {displayName}
                            </span>
                            {fileSize > 0 && (
                                <span className="text-[9px] text-text-muted mt-[1px]">
                                    {formatFileSize(fileSize)}
                                </span>
                            )}
                        </div>
                    </a>
                );
            })}
        </div>
    );
};

export default memo(PostDocuments, (prev, next) => {
    return prev.documents === next.documents;
});