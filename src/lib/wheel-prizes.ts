export type WheelPrize = {
    value: number;
    label: string;
    color: string;
};

export const WHEEL_PRIZES: WheelPrize[] = [
    { value: 1000, label: '1.000 XP', color: '#3b82f6' },
    { value: 5000, label: '5.000 XP', color: '#a855f7' },
    { value: 10000, label: '10.000 XP', color: '#ef4444' },
    { value: 20000, label: '20.000 XP', color: '#eab308' },
    { value: 30000, label: '30.000 XP', color: '#22c55e' },
    { value: 40000, label: '40.000 XP', color: '#ec4899' },
    { value: 50000, label: '50.000 XP', color: '#f97316' },
];
