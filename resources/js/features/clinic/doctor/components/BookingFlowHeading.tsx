interface BookingFlowHeadingProps {
    stepLabel: string;
    heading: string;
}

export function BookingFlowHeading({ stepLabel, heading }: BookingFlowHeadingProps) {
    return (
        <>
            <p className="text-xs font-medium text-slate-500">{stepLabel}</p>
            <h2 id="booking-flow-heading" className="mt-1 text-lg font-semibold text-slate-900">
                {heading}
            </h2>
        </>
    );
}
