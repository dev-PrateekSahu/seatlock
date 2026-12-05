import api from "../api/client";
import { useState } from "react";

function RegisterPage() {
    const [email,setEmail] = useState('');
    const [password,setPassword] = useState('');
    const [name,setName] = useState('');
    const [loading,setLoading] = useState(false);
    const [error,setError] = useState('');
    const [message,setMessage] = useState('');

    async function handleSubmit(e){
        e.preventDefault();
        setLoading(true);
        setError('');
        setMessage('');

        try{
            const response = await api.post('/auth/register',{
                name:name,
                email:email,
                password:password
            });

            setMessage(`Account created for ${response.data.user.name}!. You can login.`);
            setEmail('');
            setPassword('');
            setName('');
        }catch(err){
            if(err.response && err.response.data && err.response.data.error){
                setError(err.response.data.error);
            }else{
                setError(err.message || "Registration failed");
            }
        }finally{
            setLoading(false);
        }
    }

    let errorBox = null;
    if(error){
        errorBox = <p className="text-sm text-red-400">{error}</p>
    }

    let messageBox =null;
    if(message){
        messageBox = <p className="text-sm text-emerald-400">{message}</p>;
    }

    let buttonText = "Register";
    if(loading){
        buttonText = "Registering...";
    }

    return (
        <div className="max-w-sm space-y-4">
            <h1 className="text-2xl font-bold text-slate-100">Register</h1>

            <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1">
                    <label className="block text-sm text-slate-300">Name</label>
                    <input type="text" value = {name} onChange={(e)=>{
                        setName(e.target.value)
                    }} required className="w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 text-slate-100" />
                </div>
                <div className="space-y-1">
                    <label className="block text-sm text-slate-300">Email</label>
                    <input type="email" value = {email} onChange={(e)=>{
                        setEmail(e.target.value)
                    }} required className="w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 text-slate-100" />
                </div>

                <div className="space-y-1">
                    <label className="block text-sm text-slate-300">Password</label>
                    <input type="password" value = {password} onChange={(e)=>{
                        setPassword(e.target.value)
                    }} required className="w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 text-slate-100" />
                </div>

                {errorBox}
                {messageBox}
                
                <button type="submit" disabled={loading} className="w-full py-2 rounded bg-emerald-500 text-slate-950 font-medium hover:bg-emerald-400 disabled:opacity-50">
                    {buttonText}
                </button>

            </form>
        </div>
    )

    }

export default RegisterPage;