import { Link, useParams } from 'react-router-dom';

const FooterInfo = () => {
  const { section = '' } = useParams();
  const title = section
    .split('-')
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(' ');

  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center gap-5 px-5 text-center">
      <h1 className="text-3xl font-semibold text-richblack-5">{title}</h1>
      <p className="max-w-xl text-richblack-300">
        This section is not available yet. Contact us if you need help finding information.
      </p>
      <div className="flex gap-3">
        <Link to="/contact" className="rounded-md bg-yellow-50 px-5 py-2 font-semibold text-richblack-900">Contact Us</Link>
        <Link to="/" className="rounded-md bg-richblack-700 px-5 py-2 font-semibold text-richblack-5">Home</Link>
      </div>
    </main>
  );
};

export default FooterInfo;
