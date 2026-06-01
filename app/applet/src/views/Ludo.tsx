import React, { useState, useEffect, useMemo } from 'react';
import { ArrowLeft, Coins, Loader2, Play, Globe, RotateCcw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface LudoProps {
    userName?: string;
    userEmail?: string;
    balance: number;
    onBack: () => void;
}

const PLAYERS = [
   { colorIdx: 0, name: 'Yellow', hex: '#fbbf24', start: 0, homeBase: 100 },
   { colorIdx: 1, name: 'Green', hex: '#22c55e', start: 39, homeBase: 110 },
   { colorIdx: 2, name: 'Red', hex: '#ef4444', start: 26, homeBase: 120 },
   { colorIdx: 3, name: 'Blue', hex: '#3b82f6', start: 13, homeBase: 130 }
];
const STARS = [0, 8, 13, 21, 26, 34, 39, 47];

const getNextPos = (color: number, pos: number, roll: number) => {
    if (pos === -1) return roll === 6 ? PLAYERS[color].start : -1;
    const homeBase = 100 + (color * 10);
    if (pos >= homeBase) {
        const next = pos + roll;
        return next <= homeBase + 5 ? next : -1;
    }
    const endTrack = (PLAYERS[color].start + 50) % 52;
    const distToHome = (endTrack - pos + 52) % 52;
    if (roll > distToHome) {
        const overflow = roll - distToHome - 1;
        return homeBase + overflow <= homeBase + 5 ? homeBase + overflow : -1;
    }
    return (pos + roll) % 52;
};

const getBoardCoords = (pos: number, color: number) => {
    const CELL_SIZE = 100 / 15; // 6.66%
    const c = (x: number) => x * CELL_SIZE;
    
    if (pos === -1) {
        // Base coordinates mapped visually
        const bases = {
            0: [{x:2,y:11}, {x:3,y:11}, {x:2,y:12}, {x:3,y:12}],
            1: [{x:2,y:2}, {x:3,y:2}, {x:2,y:3}, {x:3,y:3}],
            2: [{x:11,y:2}, {x:12,y:2}, {x:11,y:3}, {x:12,y:3}],
            3: [{x:11,y:11}, {x:12,y:11}, {x:11,y:12}, {x:12,y:12}]
        } as any;
        return bases[color].map((p: any) => ({ left: `${c(p.x)}%`, top: `${c(p.y)}%`, width: `${CELL_SIZE}%`, height: `${CELL_SIZE}%` }));
    }
    
    let x=0, y=0;
    if (pos >= 100 && pos < homeBaseFor(color) + 5) {
        // Home straights
        const hb = pos - homeBaseFor(color) + 1; // 1 to 5
        if (color === 0) { x = hb; y = 7; } // Yellow goes right
        else if (color === 1) { x = 7; y = hb; } // Green goes down
        else if (color === 2) { x = 14-hb; y = 7; } // Red goes left
        else if (color === 3) { x = 7; y = 14-hb; } // Blue goes up
    } else if (pos >= homeBaseFor(color) + 5) {
        // Finished
        if (color === 0) { x = 6; y = 7; }
        else if (color === 1) { x = 7; y = 6; }
        else if (color === 2) { x = 8; y = 7; }
        else if (color === 3) { x = 7; y = 8; }
    } else {
        // Track 0-51
        const track = [
            { x: 1, y: 8 }, { x: 2, y: 8 }, { x: 3, y: 8 }, { x: 4, y: 8 }, { x: 5, y: 8 },
            { x: 6, y: 9 }, { x: 6, y: 10 }, { x: 6, y: 11 }, { x: 6, y: 12 }, { x: 6, y: 13 }, { x: 6, y: 14 },
            { x: 7, y: 14 }, { x: 8, y: 14 }, { x: 8, y: 13 }, { x: 8, y: 12 }, { x: 8, y: 11 }, { x: 8, y: 10 }, { x: 8, y: 9 },
            { x: 9, y: 8 }, { x: 10, y: 8 }, { x: 11, y: 8 }, { x: 12, y: 8 }, { x: 13, y: 8 }, { x: 14, y: 8 },
            { x: 14, y: 7 }, { x: 14, y: 6 }, { x: 13, y: 6 }, { x: 12, y: 6 }, { x: 11, y: 6 }, { x: 10, y: 6 }, { x: 9, y: 6 },
            { x: 8, y: 5 }, { x: 8, y: 4 }, { x: 8, y: 3 }, { x: 8, y: 2 }, { x: 8, y: 1 }, { x: 8, y: 0 },
            { x: 7, y: 0 }, { x: 6, y: 0 }, { x: 6, y: 1 }, { x: 6, y: 2 }, { x: 6, y: 3 }, { x: 6, y: 4 }, { x: 6, y: 5 },
            { x: 5, y: 6 }, { x: 4, y: 6 }, { x: 3, y: 6 }, { x: 2, y: 6 }, { x: 1, y: 6 }, { x: 0, y: 6 },
            { x: 0, y: 7 }, { x: 0, y: 8 }
        ];
        x = track[pos].x;
        y = track[pos].y;
    }
    return { left: `${c(x)}%`, top: `${c(y)}%`, width: `${CELL_SIZE}%`, height: `${CELL_SIZE}%` };
};

const homeBaseFor = (color: number) => PLAYERS[color].homeBase;

export default function LudoView({ userName, userEmail, balance, onBack }: LudoProps) {
    const [gameId, setGameId] = useState<string | null>(null);
    const [game, setGame] = useState<any>(null);
    
    // UI state
    const [betAmount, setBetAmount] = useState<string>('50');
    const [playerCount, setPlayerCount] = useState<2 | 4>(2);
    const [isMatching, setIsMatching] = useState(false);
    
    // Engine State variables
    const [isRolling, setIsRolling] = useState(false);
    const [pendingMoves, setPendingMoves] = useState<{pawnIdx: number, target: number}[]>([]); // which pawns can move
    
    const isFree = game?.isFree;
    
    const fetchState = async () => {
        if (!gameId) return;
        try {
            const res = await fetch(`/api/ludo/${gameId}?t=${Date.now()}`);
            const data = await res.json();
            if (data.success) {
                setGame(data.data);
            }
        } catch (e) {
            console.error(e);
        }
    };

    useEffect(() => {
        if (!gameId) return;
        fetchState();
        const interval = setInterval(fetchState, 3000); // Polling for multiplayer
        return () => clearInterval(interval);
    }, [gameId]); // eslint-disable-line

    const syncState = async (newState: any, lastRoll?: number | null, newTurnIndex?: number, winner?: number) => {
        try {
            const payload = {
                email: userEmail,
                newState,
                lastRoll: lastRoll === undefined ? null : lastRoll,
                turnIndex: newTurnIndex,
                winner
            };
            const res = await fetch(`/api/ludo/${gameId}/sync`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (data.success) {
                setGame(data.data);
            }
        } catch(e) {
            console.error('Failed to sync', e);
        }
    }

    const initEngine = () => {
        // Initial setup for board pawns
        const initialPawns: Record<number, number[]> = {};
        PLAYERS.forEach(p => { initialPawns[p.colorIdx] = [-1, -1, -1, -1]; });
        
        syncState({
            pawns: initialPawns,
            rollAvailable: true
        }, null, 0); // initial turn is 0
    };

    useEffect(() => {
        if (game && !game.gameState && game.status === 'playing') {
            // First player initializes the game state
            if (game.players[0].email === userEmail || isFree) {
                initEngine();
            }
        }
    }, [game]); // eslint-disable-line

    // Automation for Bots and Auto-skips
    useEffect(() => {
        if (!game || !game.gameState || game.status !== 'playing') return;
        
        const turnColor = game.players[game.turnIndex].color;
        const activePlayer = game.players[game.turnIndex];
        const amIActive = activePlayer.email === userEmail;
        const isBot = activePlayer.email.startsWith('bot');
        const state = game.gameState;
        
        // In multilayer, only player 1 should run the bots to prevent dual actions
        const amIHost = game.players[0].email === userEmail || isFree;
        
        if (state.rollAvailable) {
            if (isBot && amIHost) {
                const auto = setTimeout(() => handleRoll(true), 1500);
                return () => clearTimeout(auto);
            }
        } else {
            // Roll taken, need to pick a move
            if (pendingMoves.length === 0) {
                // Must be calculated!
                const moves = calculateAvailableMoves(turnColor, game.lastRoll);
                if (moves.length === 0) {
                    // Turn skipped
                    if (amIActive || (isBot && amIHost)) {
                        const skip = setTimeout(() => {
                            syncState(
                                { ...state, rollAvailable: true }, 
                                game.lastRoll,
                                (game.turnIndex + 1) % game.players.length
                            );
                        }, 1000);
                        return () => clearTimeout(skip);
                    }
                } else if (moves.length === 1 && (amIActive || (isBot && amIHost))) {
                    // Auto move if only 1 option
                    const auto = setTimeout(() => executeMove(moves[0].pawnIdx, moves[0].target, turnColor), 600);
                    return () => clearTimeout(auto);
                } else if (isBot && amIHost && moves.length > 1) {
                    // Bot picks random move
                    const auto = setTimeout(() => {
                        const pick = moves[Math.floor(Math.random() * moves.length)];
                        executeMove(pick.pawnIdx, pick.target, turnColor);
                    }, 800);
                    return () => clearTimeout(auto);
                } else if (amIActive) {
                    setPendingMoves(moves);
                }
            }
        }
    }, [game, pendingMoves.length]); // eslint-disable-line

    const calculateAvailableMoves = (color: number, roll: number) => {
        const pawns = game.gameState.pawns[color];
        const moves: {pawnIdx: number, target: number}[] = [];
        pawns.forEach((pos: number, idx: number) => {
            const next = getNextPos(color, pos, roll);
            if (next !== -1) moves.push({ pawnIdx: idx, target: next });
        });
        return moves;
    };

    const executeMove = (pawnIdx: number, target: number, color: number) => {
        const state = game.gameState;
        const newPawns = JSON.parse(JSON.stringify(state.pawns));
        newPawns[color][pawnIdx] = target;
        
        let gotKill = false;
        
        if (target >= 0 && target <= 51 && !STARS.includes(target)) {
            // Check collisions
            Object.keys(newPawns).forEach(cIdStr => {
                const cId = parseInt(cIdStr);
                if (cId !== color) {
                    newPawns[cId].forEach((oppPos: number, idx: number) => {
                        if (oppPos === target) {
                            newPawns[cId][idx] = -1;
                            gotKill = true;
                        }
                    });
                }
            });
        }
        
        const homeBase = homeBaseFor(color);
        const countBefore = state.pawns[color].filter((x: number) => x === homeBase + 5).length;
        const countAfter = newPawns[color].filter((x: number) => x === homeBase + 5).length;
        const gotHome = countAfter > countBefore;
        const hasWon = countAfter === 4;
        
        let nextTurn = game.turnIndex;
        if (!hasWon && game.lastRoll !== 6 && !gotKill && !gotHome) {
            nextTurn = (game.turnIndex + 1) % game.players.length;
        }

        setPendingMoves([]); // clear local state
        syncState(
            { ...state, pawns: newPawns, rollAvailable: true },
            game.lastRoll,
            nextTurn,
            hasWon ? color : undefined
        );
    };

    const handleMatchmake = async (isFreeMode: boolean) => {
        const bet = Number(betAmount);
        if (!isFreeMode && (isNaN(bet) || bet <= 0)) return alert('Invalid bet amount');
        if (!isFreeMode && bet > balance) return alert('Insufficient balance');

        setIsMatching(true);
        try {
            const res = await fetch('/api/ludo/matchmake', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: userEmail, name: userName, betAmount: bet, playerCount, isFree: isFreeMode })
            });
            const data = await res.json();
            if (data.success) {
                setGameId(data.gameId);
                fetchState();
            } else {
                alert(data.message || 'Failed to matchmake');
            }
        } catch (e) {
            console.error(e);
            alert('Something went wrong');
        }
        setIsMatching(false);
    };

    const handleRoll = (isBot: boolean = false) => {
        setIsRolling(true);
        const roll = Math.floor(Math.random() * 6) + 1;
        
        // animation
        setTimeout(() => {
            syncState({ ...game.gameState, rollAvailable: false }, roll, game.turnIndex);
            setIsRolling(false);
        }, 600);
    };

    const leaveMatch = () => {
        setGameId(null);
        setGame(null);
    }

    if (!gameId) {
        return (
            <div className="flex flex-col h-full bg-slate-900 relative overflow-hidden" 
                 style={{ 
                     backgroundImage: "url('https://storage.googleapis.com/mrx-uploads/chat-images/341114247791/e0fb9fae-d4c3-4d7a-ac38-d6211832961e.jpeg')",
                     backgroundSize: 'cover',
                     backgroundPosition: 'center',
                     backgroundBlendMode: 'overlay'
                 }}>
                <div className="absolute inset-0 bg-black/60 backdrop-blur-sm z-0"></div>

                <div className="p-6 pt-12 flex-1 flex flex-col z-10">
                    <div className="flex items-center mb-8">
                        <button onClick={onBack} className="p-2 bg-white/10 hover:bg-white/20 rounded-full mr-4 transition-colors">
                            <ArrowLeft className="w-6 h-6 text-white" />
                        </button>
                        <div>
                            <h1 className="text-3xl font-black text-white tracking-tight flex items-center drop-shadow-md">
                                Ludo Original
                            </h1>
                            <p className="text-emerald-300 text-sm font-bold mt-1 tracking-wide">PLAY & EARN REWARDS</p>
                        </div>
                    </div>

                    <div className="bg-white/95 backdrop-blur-md p-6 rounded-[30px] shadow-2xl border border-white/20 flex-1 flex flex-col max-w-sm mx-auto w-full relative overflow-y-auto">
                        <div className="text-center mb-6 relative z-10 shrink-0">
                            <div className="w-20 h-20 bg-gradient-to-br from-emerald-400 to-emerald-600 rounded-3xl mx-auto flex items-center justify-center mb-4 shadow-xl shadow-emerald-500/30 rotate-12 border-4 border-white">
                                <span className="text-4xl">🎲</span>
                            </div>
                            <h2 className="text-2xl font-black text-slate-800 mb-1">Select Game Mode</h2>
                            <p className="text-slate-600 font-medium text-sm px-4">Choose your preferred table style.</p>
                        </div>
                        
                        <div className="flex bg-slate-200 rounded-lg p-1 mb-6 shrink-0">
                            <button
                                onClick={() => setPlayerCount(2)}
                                className={`flex-1 py-2 rounded-md font-bold text-sm transition-all ${playerCount === 2 ? 'bg-white text-slate-900 shadow-md' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                2 Players
                            </button>
                            <button
                                onClick={() => setPlayerCount(4)}
                                className={`flex-1 py-2 rounded-md font-bold text-sm transition-all ${playerCount === 4 ? 'bg-white text-slate-900 shadow-md' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                4 Players
                            </button>
                        </div>

                        <div className="space-y-4 relative z-10 pb-4 shrink-0">
                            <button
                                onClick={() => handleMatchmake(true)}
                                disabled={isMatching}
                                className="w-full bg-slate-100 hover:bg-slate-200 border-2 border-slate-300 text-slate-800 font-bold py-5 rounded-2xl transition-all flex flex-col justify-center items-center gap-2 group"
                            >
                                <div className="flex items-center text-lg uppercase tracking-wider">
                                    <Play className="w-5 h-5 mr-2 text-indigo-500 group-hover:scale-110 transition-transform" /> 
                                    Free Table
                                </div>
                                <span className="text-xs text-slate-500 font-medium uppercase tracking-widest">Play vs {playerCount - 1} Bot{playerCount > 2 ? 's' : ''}</span>
                            </button>
                            
                            <hr className="border-slate-200 my-2" />

                            <div>
                                <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Bet Amount (Coins)</label>
                                <div className="relative">
                                    <div className="absolute inset-y-0 left-0 pl-5 flex items-center pointer-events-none">
                                        <Coins className="text-emerald-500 w-5 h-5" />
                                    </div>
                                    <input
                                        type="number"
                                        value={betAmount}
                                        onChange={(e) => setBetAmount(e.target.value)}
                                        className="w-full bg-slate-50 border-2 border-slate-200 rounded-2xl py-4 pl-12 pr-4 text-slate-800 font-bold focus:outline-none focus:border-emerald-500 focus:bg-white transition-all text-lg"
                                        placeholder="50"
                                    />
                                </div>
                                <p className="text-[10px] text-center text-slate-400 mt-2 font-bold uppercase tracking-widest">Win Pot: {Number(betAmount) * playerCount || 0} Coins</p>
                            </div>

                            <button
                                onClick={() => handleMatchmake(false)}
                                disabled={isMatching}
                                className="w-full bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 active:from-emerald-700 active:to-emerald-800 text-white font-black py-5 rounded-2xl shadow-xl shadow-emerald-500/30 transition-all flex justify-center items-center text-lg tracking-wide uppercase"
                            >
                                {isMatching ? (
                                    <><Loader2 className="w-6 h-6 animate-spin mr-3" /> Booking...</>
                                ) : (
                                    <><Globe className="w-5 h-5 mr-2 opacity-80" /> Online Table</>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    if (!game || !game.gameState || game.status === 'waiting') {
        return (
             <div className="flex flex-col h-full bg-slate-900 items-center justify-center relative bg-cover bg-center" style={{ backgroundImage: "url('https://storage.googleapis.com/mrx-uploads/chat-images/341114247791/e0fb9fae-d4c3-4d7a-ac38-d6211832961e.jpeg')" }}>
                 <div className="absolute inset-0 bg-black/80 backdrop-blur-md"></div>
                 <Loader2 className="w-12 h-12 animate-spin text-emerald-400 mb-6 relative z-10" />
                 <p className="text-white font-bold text-xl relative z-10 tracking-widest animate-pulse">
                     {game?.status === 'waiting' ? `WAITING FOR ${game.playerCount - game.players.length} PLAYER(S)...` : 'LOADING MATCH...'}
                 </p>
                 {game?.status === 'waiting' && <button onClick={leaveMatch} className="mt-8 px-6 py-2 border-2 border-white/20 text-white font-bold rounded-lg relative z-10 hover:bg-white/10">CANCEL</button>}
             </div>
        );
    }

    // GAME RENDER
    const state = game.gameState;
    const activePlayer = game.players[game.turnIndex];
    const amIActive = activePlayer?.email === userEmail;
    
    // Group pawns by position so we can stack them visually just a bit
    const pawnGroups: Record<number, {color: number, idx: number, pos: number, count: number, order: number}[]> = {};
    Object.keys(state.pawns).forEach(cStr => {
        const c = parseInt(cStr);
        state.pawns[c].forEach((pos: number, idx: number) => {
            if (pos !== -1 && pos < homeBaseFor(c) + 5) { // don't cluster base or finished inside here
                if (!pawnGroups[pos]) pawnGroups[pos] = [];
                pawnGroups[pos].push({ color: c, idx, pos, count: 0, order: pawnGroups[pos].length });
            }
        });
    });
    // Set counts
    Object.keys(pawnGroups).forEach(pos => {
        pawnGroups[parseInt(pos)].forEach(p => p.count = pawnGroups[parseInt(pos)].length);
    });

    const getPawnOffset = (count: number, order: number) => {
        if (count === 1) return { x: 0, y: 0 };
        if (count === 2) return { x: order === 0 ? -15 : 15, y: 0 };
        if (count === 3) return { x: order === 0 ? -15 : (order === 1 ? 15 : 0), y: order < 2 ? -15 : 15 };
        return { x: order % 2 === 0 ? -15 : 15, y: order < 2 ? -15 : 15 }; // 4 max
    };

    return (
        <div className="flex flex-col h-[100dvh] bg-slate-100 relative max-w-md mx-auto overflow-hidden">
            
            {/* Top Bar */}
            <div className="bg-slate-900 border-b border-slate-800 p-4 flex justify-between items-center z-20 shrink-0">
                <button onClick={leaveMatch} className="p-2 bg-white/10 hover:bg-white/20 rounded-lg flex items-center justify-center text-white transition-colors">
                     <ArrowLeft className="w-5 h-5" />
                </button>
                <div className="flex-1 px-4 text-center">
                    <h2 className="text-white font-black text-sm tracking-widest opacity-80 uppercase">
                        {game.playerCount === 2 ? 'Duel Mode' : '4-Way Battle'}
                    </h2>
                </div>
                <div className="bg-emerald-500/20 px-3 py-1.5 rounded-lg border border-emerald-500/30 text-emerald-400 font-bold flex items-center text-xs">
                    <Coins className="w-3.5 h-3.5 mr-1.5" />
                    {isFree ? 'FREE' : game.betAmount * game.playerCount}
                </div>
            </div>

            {/* Players Status Overlay */}
            <div className="flex justify-between px-4 py-3 bg-white shadow-sm shrink-0">
                {game.players.map((p: any, i: number) => {
                    const isTurn = game.turnIndex === i;
                    const setup = PLAYERS[p.color];
                    return (
                        <div key={i} className={`flex flex-col items-center p-2 rounded-xl border-2 transition-all ${isTurn ? 'border-amber-400 shadow-md scale-105 bg-amber-50' : 'border-transparent opacity-60'}`}>
                            <div className="w-6 h-6 rounded-full border-2 border-white shadow-sm mb-1" style={{ backgroundColor: setup.hex }} />
                            <span className="text-[10px] font-bold text-slate-800 uppercase tracking-tight truncate max-w-[50px]">{p.name}</span>
                        </div>
                    );
                })}
            </div>

            {/* Board Area */}
            <div className="flex-1 relative flex items-center justify-center p-2">
                <div className="w-full aspect-square relative max-w-[400px]">
                    {/* Visual Board Background */}
                    <div className="absolute inset-0 grid grid-rows-[repeat(15,minmax(0,1fr))] grid-cols-[repeat(15,minmax(0,1fr))] border-[3px] border-slate-700 rounded-[30px] overflow-hidden shadow-2xl bg-[#fafafa]">
                        {Array.from({ length: 225 }).map((_, idx) => {
                            const c = idx % 15;
                            const r = Math.floor(idx / 15);
                            let bg = 'border border-slate-200/60 bg-white/50 backdrop-blur-sm';
                            let innerBase = false;
                            
                            // Colored bases
                            if (c < 6 && r < 6) bg = 'bg-emerald-400 border-black/10'; // TL (Green)
                            if (c > 8 && r < 6) bg = 'bg-rose-500 border-black/10';   // TR (Red)
                            if (c < 6 && r > 8) bg = 'bg-amber-400 border-black/10'; // BL (Yellow)
                            if (c > 8 && r > 8) bg = 'bg-blue-500 border-black/10';  // BR (Blue)
                            
                            // Base inner boxes (visual)
                            if ((c >= 1 && c <= 4 && r >= 1 && r <= 4) || 
                                (c >= 10 && c <= 13 && r >= 1 && r <= 4) ||
                                (c >= 1 && c <= 4 && r >= 10 && r <= 13) ||
                                (c >= 10 && c <= 13 && r >= 10 && r <= 13)) {
                                bg = 'bg-white shadow-xl rounded-xl z-0 scale-95 transition-all';
                                innerBase = true;
                            }
                            
                            // Track paths and home straights
                            // Yellow Home Straight
                            if (r === 7 && c >= 1 && c <= 5) bg = 'bg-amber-400/90 border border-black/5 shadow-inner';
                            // Green Home Straight
                            if (c === 7 && r >= 1 && r <= 5) bg = 'bg-emerald-400/90 border border-black/5 shadow-inner';
                            // Red Home Straight
                            if (r === 7 && c >= 9 && c <= 13) bg = 'bg-rose-500/90 border border-black/5 shadow-inner';
                            // Blue Home Straight
                            if (c === 7 && r >= 9 && r <= 13) bg = 'bg-blue-500/90 border border-black/5 shadow-inner';
                            
                            // Start positions
                            if (r === 8 && c === 1) bg = 'bg-amber-400/80 border border-black/10'; // yellow start
                            if (r === 1 && c === 6) bg = 'bg-emerald-400/80 border border-black/10'; // green start
                            if (r === 6 && c === 13) bg = 'bg-rose-500/80 border border-black/10'; // red start
                            if (r === 13 && c === 8) bg = 'bg-blue-500/80 border border-black/10'; // blue start
                            
                            // Safe Stars background
                            let star = null;
                            [
                                {x:1, y:8}, {x:6, y:12}, {x:8, y:13}, {x:12, y:8},
                                {x:13, y:6}, {x:8, y:2}, {x:6, y:1}, {x:2, y:6}
                            ].forEach(s => {
                                if (c === s.x && r === s.y) star = true;
                            });
                            
                            // Center Triangle Area
                            if (c >=6 && c <= 8 && r >= 6 && r <= 8) {
                                bg = 'bg-slate-800 scale-105 z-10 rounded-sm shadow-inner'; // Make center simply dark
                            }

                            return (
                                <div key={idx} className={`${bg} relative flex items-center justify-center`}>
                                    {star && <div className="text-black/20 text-xs sm:text-sm drop-shadow-sm">★</div>}
                                    {innerBase && <div className="absolute inset-1 rounded-full border-2 border-black/5"></div>}
                                </div>
                            );
                        })}
                    </div>

                    {/* Render Pawns */}
                    {Object.keys(state.pawns).map(cStr => {
                        const colorInt = parseInt(cStr);
                        const pInfo = PLAYERS[colorInt];
                        return state.pawns[colorInt].map((pos: number, idx: number) => {
                            const isSelectable = pendingMoves.some(m => m.pawnIdx === idx && colorInt === activePlayer.color && amIActive);
                            let style = getBoardCoords(pos, colorInt);
                            let transform = 'translate(0px, 0px)';
                            
                            if (pos === -1) {
                                // it's an array of length 4 for bases.
                                style = (style as any)[idx];
                            } else if (pos < homeBaseFor(colorInt) + 5) {
                                // find group offset
                                const groupInfo = pawnGroups[pos]?.find(g => g.color === colorInt && g.idx === idx);
                                if (groupInfo) {
                                    const o = getPawnOffset(groupInfo.count, groupInfo.order);
                                    transform = `translate(${o.x}%, ${o.y}%) scale(${groupInfo.count > 1 ? 0.75 : 1})`;
                                }
                            }
                            
                            return (
                                <motion.button
                                    key={`${colorInt}-${idx}`}
                                    disabled={!isSelectable}
                                    onClick={() => {
                                        const move = pendingMoves.find(m => m.pawnIdx === idx);
                                        if (move) executeMove(idx, move.target, colorInt);
                                    }}
                                    className="absolute flex items-center justify-center z-10 pointer-events-auto"
                                    style={style}
                                >
                                    <motion.div 
                                        animate={{ transform }}
                                        transition={{ type: "spring", stiffness: 300, damping: 20 }}
                                        className={`w-[70%] h-[70%] rounded-full border-[2.5px] border-white shadow-[0_2px_5px_rgba(0,0,0,0.5)] ${isSelectable ? 'animate-bounce shadow-[0_0_15px_white]' : ''}`}
                                        style={{ backgroundColor: pInfo.hex, cursor: isSelectable ? 'pointer' : 'default' }}
                                    >
                                        <div className="w-[30%] h-[30%] bg-white/40 rounded-full mx-auto mt-[10%]"></div>
                                    </motion.div>
                                    
                                    {isSelectable && <div className="absolute inset-0 bg-white/40 rounded-full animate-ping z-0"></div>}
                                </motion.button>
                            );
                        });
                    })}
                </div>
            </div>

            {/* Dice Control Area */}
            <div className="px-6 py-6 pb-8 bg-white border-t border-slate-200 shrink-0 flex items-center justify-between">
                <div className="flex-1">
                    <h3 className="text-xl font-black text-slate-800 flex items-center">
                        {game.status === 'playing' ? (
                            <>
                                <span className="w-3 h-3 rounded-full mr-2 shadow-sm border border-black/10" style={{ backgroundColor: PLAYERS[activePlayer?.color]?.hex }}></span>
                                {amIActive ? 'YOUR TURN' : `${activePlayer?.name.toUpperCase()}'S TURN`}
                            </>
                        ) : 'GAME OVER'}
                    </h3>
                    <p className="text-slate-500 font-medium text-xs mt-1">
                        {game.status === 'finished' ? 
                            (game.winner === PLAYERS.find(p => p.colorIdx === activePlayer.color)?.colorIdx ? 'Won the Match!' : 'Finished!')
                        : (state.rollAvailable ? (amIActive ? 'Roll the dice' : 'Waiting for roll...') : (pendingMoves.length > 0 ? 'Select a pawn to move' : (amIActive ? 'No moves available' : 'Moving...')))}
                    </p>
                </div>
                
                <div className="relative">
                    {/* Dice Button */}
                    <button
                        onClick={() => handleRoll(false)}
                        disabled={!amIActive || !state.rollAvailable || isRolling || game.status !== 'playing'}
                        className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl flex items-center justify-center text-4xl sm:text-5xl shadow-xl transition-all border-4 relative z-10 bg-white
                                  ${(!amIActive || !state.rollAvailable || game.status !== 'playing') ? 'opacity-75 cursor-not-allowed border-slate-200' : 'cursor-pointer hover:-translate-y-1 hover:shadow-2xl active:translate-y-0 active:scale-95'}
                                  ${(amIActive && state.rollAvailable) ? 'border-indigo-400 shadow-[0_4px_25px_rgba(99,102,241,0.4)]' : ''}`}
                    >
                        {isRolling ? (
                            <Loader2 className="w-8 h-8 sm:w-10 sm:h-10 animate-spin text-slate-800" />
                        ) : (
                            <span className="font-extrabold text-slate-800 drop-shadow-sm">
                                {game.lastRoll ? (
                                    ['⚀','⚁','⚂','⚃','⚄','⚅'][game.lastRoll - 1]
                                ) : '🎲'}
                            </span>
                        )}
                        
                        {(amIActive && state.rollAvailable && !isRolling) && (
                            <span className="absolute -top-2 -right-2 flex h-4 w-4">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-4 w-4 bg-indigo-500"></span>
                            </span>
                        )}
                    </button>
                </div>
            </div>

            {/* Game Over Overlay */}
            <AnimatePresence>
                {game.status === 'finished' && (
                    <motion.div 
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="absolute inset-0 bg-slate-900/80 backdrop-blur-sm z-50 flex items-center justify-center p-6"
                    >
                        <motion.div 
                            initial={{ scale: 0.9, y: 20 }}
                            animate={{ scale: 1, y: 0 }}
                            className="bg-white p-8 rounded-[32px] w-full max-w-sm text-center shadow-2xl"
                        >
                            <div className="w-24 h-24 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner">
                                <span className="text-5xl">👑</span>
                            </div>
                            <h2 className="text-3xl font-black text-slate-900 mb-2 tracking-tight">
                                {game.players.find((p:any) => p.color === game.winner)?.name.toUpperCase()} WINS!
                            </h2>
                            <p className="text-slate-500 font-bold mb-8 uppercase tracking-widest text-sm">
                                {game.isFree ? 'Free practice match' : `Won ${game.betAmount * game.playerCount} Coins`}
                            </p>
                            <button onClick={leaveMatch} className="w-full bg-slate-900 hover:bg-black text-white font-black py-4 rounded-xl text-lg uppercase tracking-wider transition-all">
                                Return to Lobby
                            </button>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

        </div>
    );
}
