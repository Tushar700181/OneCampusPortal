import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { toast } from 'sonner';
import { API_URL } from './api';
import { useAuth } from './auth';
import type { Complaint, Leave, Order } from './types';

/** Opens one Socket.IO connection per signed-in session and turns server events into cache updates and toasts. */
export function useRealtime() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!user) return;
    const socket: Socket = io(API_URL || undefined, { withCredentials: true, transports: ['websocket', 'polling'] });
    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('order:new', (o: Order) => {
      toast.success(`New order from ${o.studentName}`, { description: o.items.map((i) => `${i.qty}× ${i.name}`).join(', ') });
      qc.invalidateQueries({ queryKey: ['vendor-orders'] });
      qc.invalidateQueries({ queryKey: ['vendor-stats'] });
    });
    socket.on('order:updated', (o: Order) => {
      if (user.role === 'student' || user._id === o.studentId) toast(`Order ${o.status.toLowerCase()}`, { description: `${o.cafeName} · ${o.items.length} item(s)` });
      qc.invalidateQueries({ queryKey: ['my-orders'] });
      qc.invalidateQueries({ queryKey: ['vendor-orders'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    });
    socket.on('complaint:new', (c: Complaint) => {
      toast(`New complaint ${c.code}`, { description: c.title });
      qc.invalidateQueries({ queryKey: ['complaint-queue'] });
    });
    socket.on('complaint:updated', (c: Complaint) => {
      toast(`${c.code} is now ${c.status}`, { description: c.adminResponse || c.title });
      qc.invalidateQueries({ queryKey: ['my-complaints'] });
    });
    socket.on('leave:new', (l: Leave) => {
      toast(`Leave request from ${l.studentName}`);
      qc.invalidateQueries({ queryKey: ['all-leaves'] });
    });
    socket.on('leave:updated', (l: Leave) => {
      toast(`Your leave was ${l.status.toLowerCase()}`, { description: l.adminComment });
      qc.invalidateQueries({ queryKey: ['my-leaves'] });
    });
    socket.on('appointment:new', () => {
      toast('New appointment request');
      qc.invalidateQueries({ queryKey: ['appointments'] });
    });
    socket.on('appointment:updated', (a: { status: string }) => {
      toast(`Appointment ${a.status}`);
      qc.invalidateQueries({ queryKey: ['appointments'] });
    });

    return () => {
      socket.disconnect();
    };
  }, [user, qc]);

  return connected;
}
