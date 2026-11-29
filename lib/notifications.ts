import prisma from '@/lib/prisma';

export interface CreateNotificationParams {
  userId: string;
  title: string;
  content: string;
  type:
    | 'booking_request'
    | 'booking_confirmed'
    | 'booking_rejected'
    | 'booking_cancelled'
    | 'booking_completed'
    | 'partner_application_approved'
    | 'partner_application_rejected'
    | 'system';
  link?: string;
}

export async function createNotification(params: CreateNotificationParams) {
  try {
    const notif = await prisma.notification.create({
      data: {
        user_id: params.userId,
        title: params.title,
        content: params.content,
        type: params.type,
        link: params.link || null,
        is_read: false,
      },
    });
    return notif;
  } catch (error) {
    console.error('Lỗi khi gửi thông báo in-app:', error);
    return null;
  }
}
