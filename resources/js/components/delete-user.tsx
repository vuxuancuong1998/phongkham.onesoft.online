import { Form } from '@inertiajs/react';
import { useRef } from 'react';
import ProfileController from '@/actions/App/Http/Controllers/Settings/ProfileController';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';

export default function DeleteUser() {
    const passwordInput = useRef<HTMLInputElement>(null);

    return (
        <section className="his-settings-panel his-settings-panel--danger">
            <Heading
                variant="small"
                title="Xóa tài khoản"
                description="Sau khi xóa tài khoản, bạn sẽ mất quyền truy cập bằng tài khoản này."
            />
            <div>
                <Dialog>
                    <DialogTrigger asChild>
                        <Button
                            variant="destructive"
                            data-test="delete-user-button"
                        >
                            Xóa tài khoản
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="his-settings-dialog">
                        <DialogTitle>
                            Xác nhận xóa tài khoản
                        </DialogTitle>
                        <DialogDescription>
                            Thao tác này không thể hoàn tác. Nhập mật khẩu hiện tại để xác nhận.
                        </DialogDescription>

                        <Form
                            {...ProfileController.destroy.form()}
                            options={{
                                preserveScroll: true,
                            }}
                            onError={() => passwordInput.current?.focus()}
                            resetOnSuccess
                            className="space-y-6"
                        >
                            {({ resetAndClearErrors, processing, errors }) => (
                                <>
                                    <div className="grid gap-2">
                                        <Label
                                            htmlFor="delete-account-password"
                                        >
                                            Mật khẩu hiện tại
                                        </Label>

                                        <PasswordInput
                                            id="delete-account-password"
                                            name="password"
                                            ref={passwordInput}
                                            placeholder="Nhập mật khẩu hiện tại" required
                                            autoComplete="current-password"
                                        />

                                        <InputError message={errors.password} />
                                    </div>

                                    <DialogFooter className="gap-2">
                                        <DialogClose asChild>
                                            <Button
                                                variant="secondary"
                                                onClick={() =>
                                                    resetAndClearErrors()
                                                }
                                            >
                                                Hủy
                                            </Button>
                                        </DialogClose>

                                        <Button
                                            variant="destructive"
                                            disabled={processing}
                                            asChild
                                        >
                                            <button
                                                type="submit"
                                                data-test="confirm-delete-user-button"
                                            >
                                                Xóa tài khoản
                                            </button>
                                        </Button>
                                    </DialogFooter>
                                </>
                            )}
                        </Form>
                    </DialogContent>
                </Dialog>
            </div>
        </section>
    );
}
