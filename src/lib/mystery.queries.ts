import { queryOptions } from '@tanstack/react-query';
import { hostEvent, guestGame } from './mystery.functions';

export const hostEventOptions = (eventId: string, userId: string) => queryOptions({ queryKey: ['host-event', userId, eventId], queryFn: () => hostEvent({ data: { eventId } }) });
export const guestGameOptions = (token: string) => queryOptions({ queryKey: ['guest-game', token], queryFn: () => guestGame({ data: { token } }), refetchInterval: 5000 });