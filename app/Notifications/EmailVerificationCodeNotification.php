<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class EmailVerificationCodeNotification extends Notification
{
    public function __construct(public readonly string $code) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('Mã xác minh email CareOne')
            ->greeting('Xin chào '.$notifiable->name.',')
            ->line('Mã xác minh của bạn là **'.$this->code.'**.')
            ->line('Nhập mã này trên màn hình xác minh CareOne trong vòng 5 phút.')
            ->line('Nếu bạn không yêu cầu mã, hãy bỏ qua email này.');
    }
}
