import { Link } from 'react-router-dom';
import { Leaf, ShieldCheck, MapPin, HeartHandshake } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-forest-950 text-forest-100 border-t border-forest-900 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="md:col-span-2 space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-forest-700 text-white flex items-center justify-center">
              <Leaf className="w-5 h-5" />
            </div>
            <span className="text-xl font-bold text-white">FoodLoop</span>
          </div>
          <p className="text-sm text-forest-200/80 max-w-md leading-relaxed">
            Connecting restaurants, hostels, canteens, and events with verified NGOs and
            community volunteers so edible surplus feeds neighbors rather than landfills.
          </p>
          <div className="flex flex-wrap gap-4 pt-2 text-xs text-forest-300">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-forest-400" />
              Safety-First Metadata
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-forest-400" />
              OpenStreetMap Geo-Discovery
            </span>
            <span className="inline-flex items-center gap-1.5">
              <HeartHandshake className="w-4 h-4 text-forest-400" />
              Verified NGO Network
            </span>
          </div>
        </div>

        <div>
          <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-3">
            Platform
          </h4>
          <ul className="space-y-2 text-sm text-forest-200/85">
            <li>
              <Link to="/" className="hover:text-white transition-colors">
                Home
              </Link>
            </li>
            <li>
              <Link to="/discover" className="hover:text-white transition-colors">
                Discover Surplus Food
              </Link>
            </li>
            <li>
              <Link to="/register" className="hover:text-white transition-colors">
                Register Organization
              </Link>
            </li>
            <li>
              <Link to="/login" className="hover:text-white transition-colors">
                Sign In / Demo Accounts
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-3">
            Safety Transparency
          </h4>
          <p className="text-xs text-forest-200/75 leading-relaxed">
            FoodLoop displays donor-declared preparation times, storage conditions, and
            allergens. Software cannot certify food safety; receiving organizations verify
            condition upon handoff.
          </p>
        </div>
      </div>

      <div className="border-t border-forest-900 py-4 px-4 sm:px-6 lg:px-8 text-center text-xs text-forest-300/70">
        © {new Date().getFullYear()} FoodLoop — Food Waste Redistribution Platform. Built for sustainable communities.
      </div>
    </footer>
  );
}
