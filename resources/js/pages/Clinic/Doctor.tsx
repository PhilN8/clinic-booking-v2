import { Head, usePage } from '@inertiajs/react';

import { AvailabilitySection } from '@/features/clinic/doctor/components/AvailabilitySection';
import { BookingStepSection } from '@/features/clinic/doctor/components/BookingStepSection';
import { BookingSummaryAside } from '@/features/clinic/doctor/components/BookingSummaryAside';
import { DoctorHeader } from '@/features/clinic/doctor/components/DoctorHeader';
import { GuestNotice } from '@/features/clinic/doctor/components/GuestNotice';
import { useBookingFlow } from '@/features/clinic/doctor/hooks/useBookingFlow';
import ClinicLayout from '@/layouts/ClinicLayout';
import { type AuthUser, type Doctor } from '@/types/clinic';

interface DoctorProps {
    doctor: Doctor;
    date: string;
    todayDate: string;
    maxBookingDays: number;
    maxBookingDate: string;
    clinicTz: string;
}

export default function DoctorPage({ doctor, date, todayDate, maxBookingDays, maxBookingDate, clinicTz }: DoctorProps) {
    const page = usePage();
    const authUser = (page.props as { auth?: { user?: AuthUser | null } }).auth?.user ?? null;
    const isPatient = authUser !== null && authUser.role === 'patient';
    const flow = useBookingFlow({ doctor, date, isPatient, authUser });

    return (
        <>
            <Head title={`${doctor.name} — Clinic Booking`} />
            <ClinicLayout clinicTz={clinicTz}>
                <DoctorHeader
                    doctor={doctor}
                    todayDate={todayDate}
                    maxBookingDate={maxBookingDate}
                    selectedDate={flow.selectedDate}
                    onDateChange={flow.handleDateChange}
                />

                {!isPatient && <GuestNotice maxBookingDays={maxBookingDays} authUser={authUser} />}

                <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
                    <AvailabilitySection
                        selectedDate={flow.selectedDate}
                        slots={flow.slots}
                        isPending={flow.isAvailabilityPending}
                        isError={flow.isAvailabilityError}
                        availabilityError={flow.availabilityError}
                        isFetching={flow.isAvailabilityFetching}
                        refetch={flow.refetchAvailability}
                        selectedSlot={flow.selectedSlot}
                        onSelectSlot={flow.handleSelectSlot}
                    />

                    {!flow.confirmation && (
                        <BookingSummaryAside
                            stepLabel={flow.stepLabel}
                            doctorName={doctor.name}
                            selectedDate={flow.selectedDate}
                            selectedSlot={flow.selectedSlot}
                            patientDisplay={flow.patientDisplay}
                        />
                    )}

                    <BookingStepSection
                        confirmation={flow.confirmation}
                        selectedSlot={flow.selectedSlot}
                        isPatient={isPatient}
                        step={flow.step}
                        stepLabel={flow.stepLabel}
                        guestName={flow.guestName}
                        guestEmail={flow.guestEmail}
                        guestPhone={flow.guestPhone}
                        fieldErrors={flow.fieldErrors}
                        emailDescribedBy={flow.emailDescribedBy}
                        phoneDescribedBy={flow.phoneDescribedBy}
                        setGuestName={flow.setGuestName}
                        setGuestEmail={flow.setGuestEmail}
                        setGuestPhone={flow.setGuestPhone}
                        clearErrors={flow.clearErrors}
                        authUser={authUser}
                        submitError={flow.submitError}
                        isPending={flow.isBooking}
                        onBookAnother={flow.handleBookAnother}
                        onContinueToReview={flow.handleContinueToReview}
                        onConfirm={flow.handleConfirm}
                        onEditDetails={flow.handleEditDetails}
                        onCancel={flow.clearSelection}
                    />
                </div>
            </ClinicLayout>
        </>
    );
}
