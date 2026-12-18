interface FlashBannersProps {
    successMsg: string | null;
    errorMsg: string | null;
}

export function FlashBanners({ successMsg, errorMsg }: FlashBannersProps) {
    return (
        <>
            {successMsg && (
                <div
                    role="status"
                    className="mb-6 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm font-medium text-sky-900"
                >
                    {successMsg}
                </div>
            )}
            {errorMsg && (
                <div
                    role="alert"
                    className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
                >
                    {errorMsg}
                </div>
            )}
        </>
    );
}
