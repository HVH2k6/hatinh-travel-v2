'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { CheckCircle2, Loader2, ShieldAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { updateProfile } from '@/actions/account';
import { useAuth } from '@/providers/auth-provider';
import { authInputClass } from '@/components/auth/password-input';
import InputUploadSingleFile from '@/components/input/input-image-upload';

interface ProfileValues {
  username: string;
  phoneNumber: string;
  description: string;
  avatar: string;
}

interface ProfileFormProps {
  initial: ProfileValues & { email: string };
}

export default function ProfileForm({ initial }: ProfileFormProps) {
  const t = useTranslations('account');
  const { setUser } = useAuth();
  const [status, setStatus] = useState<'idle' | 'saved' | 'error'>('idle');

  const { register, control, handleSubmit, formState } = useForm<ProfileValues>({
    defaultValues: {
      username: initial.username,
      phoneNumber: initial.phoneNumber,
      description: initial.description,
      avatar: initial.avatar,
    },
  });
  const { errors, isSubmitting } = formState;

  async function onSubmit(values: ProfileValues) {
    setStatus('idle');
    const result = await updateProfile(values).catch(() => null);
    if (result?.success) {
      setUser(result.user as any);
      setStatus('saved');
    } else {
      setStatus('error');
    }
  }

  const fieldError = (message?: string) =>
    message ? <p className="text-sm text-red-600">{message}</p> : null;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-6 rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold text-slate-900">{t('profile_title')}</h2>
        <p className="text-sm text-slate-600">{t('profile_desc')}</p>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium text-slate-900">{t('avatar')}</span>
        <InputUploadSingleFile<ProfileValues> name="avatar" control={control} />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="pf-username" className="text-sm font-medium text-slate-900">{t('username')}</label>
          <input
            id="pf-username"
            autoComplete="nickname"
            aria-invalid={!!errors.username}
            className={authInputClass}
            {...register('username', {
              validate: (v) => (v.trim().length >= 2 && v.trim().length <= 60) || t('validation_username'),
            })}
          />
          {fieldError(errors.username?.message)}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="pf-email" className="text-sm font-medium text-slate-900">{t('email')}</label>
          <input id="pf-email" value={initial.email} readOnly disabled aria-describedby="pf-email-hint" className={authInputClass} />
          <p id="pf-email-hint" className="text-xs text-slate-500">{t('email_hint')}</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="pf-phone" className="text-sm font-medium text-slate-900">{t('phone')}</label>
          <input
            id="pf-phone"
            type="tel"
            autoComplete="tel"
            aria-invalid={!!errors.phoneNumber}
            className={authInputClass}
            {...register('phoneNumber', {
              validate: (v) => /^[0-9+\s.-]{0,20}$/.test(v.trim()) || t('validation_phone'),
            })}
          />
          {fieldError(errors.phoneNumber?.message)}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="pf-desc" className="text-sm font-medium text-slate-900">{t('description')}</label>
        <textarea
          id="pf-desc"
          rows={4}
          aria-invalid={!!errors.description}
          className={`${authInputClass} h-auto py-2.5`}
          {...register('description', { maxLength: { value: 500, message: t('validation_description') } })}
        />
        {fieldError(errors.description?.message)}
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5">
        <button
          type="submit"
          disabled={isSubmitting}
          className="flex h-10 items-center gap-2 rounded-md bg-orange-700 px-5 text-sm font-semibold text-white hover:bg-orange-800 disabled:opacity-70"
        >
          {isSubmitting && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {isSubmitting ? t('saving') : t('save')}
        </button>
        <span role="status" aria-live="polite" className="text-sm">
          {status === 'saved' && (
            <span className="flex items-center gap-1.5 text-teal-700">
              <CheckCircle2 className="size-4" aria-hidden="true" />
              {t('saved_ok')}
            </span>
          )}
          {status === 'error' && (
            <span className="flex items-center gap-1.5 text-red-600">
              <ShieldAlert className="size-4" aria-hidden="true" />
              {t('save_error')}
            </span>
          )}
        </span>
      </div>
    </form>
  );
}
