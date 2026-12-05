import { useEffect } from 'react';
import { useSocket } from '@/app/providers/socket-context';
import type { UserData } from '@/types/user';

export const useScreenTime = (currentUser: UserData | null | undefined): void => {
    const { socket } = useSocket();

    useEffect(() => {
        if (!currentUser || !socket) return;

        const emitVisibility = () => {
            if (socket.connected) {
                socket.emit('activity:visibility', {
                    visible: document.visibilityState === 'visible',
                });
            }
        };

        emitVisibility();

        socket.on('connect', emitVisibility);
        document.addEventListener('visibilitychange', emitVisibility);

        return () => {
            socket.off('connect', emitVisibility);
            document.removeEventListener('visibilitychange', emitVisibility);
        };
    }, [currentUser, socket]);
};