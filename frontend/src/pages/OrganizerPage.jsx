import CreateEventForm from "../components/CreateEventForm.jsx";
import GenerateSeatsForm from "../components/GenerateSeatsForm.jsx";
import UpdateEventForm from "../components/UpdateEventForm.jsx";
import CancelEventForm from "../components/CancelEventForm.jsx";

function OrganizerPage(){
    return (
        <div className="space-y-6">
            <h1 className="text-2xl font-bold text-slate-100">Organizer Portal</h1>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                <div className="p-5 rounded-lg bg-slate-900/50 border border-slate-800">
                    <CreateEventForm />
                </div>

                <div className="p-5 rounded-lg bg-slate-900/50 border border-slate-800">
                    <UpdateEventForm />
                </div>

                <div className="p-5 rounded-lg bg-slate-900/50 border border-slate-800">
                    <GenerateSeatsForm />
                </div>

                <div className="p-5 rounded-lg bg-slate-900/50 border border-slate-800">
                    <CancelEventForm />
                </div>
            </div>
        </div>
    );
}

export default OrganizerPage;