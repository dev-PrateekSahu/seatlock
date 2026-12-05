import { useState,useEffect } from "react";
import api from "./api/client";

function App(){
    const [health, setHealth] = useState(null);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);

    useEffect(()=>{
        async function checkHealth(){
            try{
                const response = await api.get('/health');
                setHealth(response.data);
            }catch(e){
                setError(e.message || "Could not reach");
            } finally{
                setLoading(false);
            }
        }
        checkHealth();
    },[]);

    let statusContent;

    if(loading){
        statusContent = <p className="text-slate-400">Checking backend connection...</p>;
    }else if (error){
        statusContent = <p className="text-red-400">Error: {error}</p>;
    }else{
        statusContent = (
            <div className="space-y-1 text-emerald-400 font-mono text-sm">
                <p>API Status: {health.status}</p>
                <p>Postgres: {health.db}</p>
                <p>Redis: {health.redis}</p>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
            <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
                <h1 className="text-2xl font-bold tracking-tight">
                    Seat<span className="text-emerald-400">Lock</span>
                </h1>
                {statusContent}
            </div>
        </div>
    );
}


export default App;