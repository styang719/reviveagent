import { MapPhotos, type MapComp, type MapPhotosHome } from '@/components/property/MapPhotos'
import hero from '@/assets/report/hero.jpg'
import kitchen from '@/assets/report/kitchen.jpg'
import living from '@/assets/report/room2.jpg'
import bath from '@/assets/report/room3.jpg'
import comp1 from '@/assets/report/comp-1.jpg'
import comp3 from '@/assets/report/comp-3.jpg'
import ranch from '@/assets/homes/03-midcentury-ranch.jpg'
import craftsman from '@/assets/homes/01-craftsman-bungalow.jpg'
import spanish from '@/assets/homes/02-spanish-revival.jpg'

// Standalone preview of the Map & photos section at the top of the Report v6 right column (Figma),
// at the column's width. The home is real (its location and county parcel); the comps are sample sales.

const HOME: MapPhotosHome = {
  address: '743 Crestview Drive',
  city: 'San Carlos, CA 94070',
  lat: 37.4896355, // the centre of its county parcel
  lng: -122.2889433,
  apn: '049430040',
  photoCount: 24,
  photos: [
    { src: hero, alt: 'Front of the home' },
    { src: kitchen, alt: 'Kitchen' },
    { src: living, alt: 'Living room' },
    { src: bath, alt: 'Primary bath' },
  ],
}

const COMPS: MapComp[] = [
  { address: '23 Emerald Glen', price: '$5.71M', sold: 'Oct 4', beds: 4, baths: 3, sqft: '3,237', distMi: 0.4, bearing: 210, condition: 'Excellent', photo: comp1 },
  { address: '902 Elm St', price: '$3.98M', sold: 'Aug 28', beds: 3, baths: 3, sqft: '3,050', distMi: 0.3, bearing: 40, condition: 'Good', photo: hero },
  { address: '118 Laurel Ave', price: '$3.41M', sold: 'Sep 12', beds: 4, baths: 2, sqft: '3,410', distMi: 0.6, bearing: 95, condition: 'Poor', photo: comp3 },
  { address: '56 Hillcrest Ct', price: '$4.62M', sold: 'Sep 30', beds: 4, baths: 3, sqft: '3,480', distMi: 0.5, bearing: 330, condition: 'Good', photo: craftsman },
  { address: '310 Oakview Way', price: '$4.15M', sold: 'Jul 19', beds: 4, baths: 2.5, sqft: '3,120', distMi: 0.7, bearing: 150, condition: 'Fair', photo: ranch },
  { address: '775 Ridgecrest Rd', price: '$5.24M', sold: 'Nov 2', beds: 5, baths: 3.5, sqft: '3,890', distMi: 0.8, bearing: 265, condition: 'Excellent', photo: spanish },
  { address: '41 Alameda Ter', price: '$3.76M', sold: 'Aug 7', beds: 3, baths: 2, sqft: '2,940', distMi: 0.9, bearing: 15, condition: 'Fair', photo: comp3 },
  { address: '1290 Summit Pl', price: '$4.88M', sold: 'Oct 21', beds: 4, baths: 3.5, sqft: '3,610', distMi: 1.0, bearing: 120, condition: 'Good', photo: comp1 },
]

export default function ReportMap() {
  return (
    <div className="min-h-screen bg-white px-4 py-10 font-sans text-[var(--ink)]">
      <div className="mx-auto w-full max-w-[792px]">
        <div className="mb-4">
          <div className="text-[13px] text-[var(--muted)]">{HOME.city}</div>
          <h1 className="text-[22px] font-medium">{HOME.address}</h1>
        </div>
        <MapPhotos home={HOME} comps={COMPS} />
        <p className="mt-3 text-[13px] text-[var(--muted)]">
          Drag to pan; use + / − (or click the map, then scroll) to zoom. Click the home to fly in to its lot; lot lines show from street level. Click a comp to see its sale.
        </p>
      </div>
    </div>
  )
}
