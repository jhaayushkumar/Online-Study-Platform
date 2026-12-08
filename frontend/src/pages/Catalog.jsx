/**
 * @file Catalog.jsx
 * @description Course catalog page displaying courses by category
 * @module pages/Catalog
 * 
 * Renders category-specific course listings with filtering options.
 * Shows popular courses, new courses, and frequently bought courses.
 * Fetches category data dynamically based on URL parameter and displays
 * course sliders and grid layouts for easy course discovery.
 */

import React, { useEffect, useState } from "react"
import { Link, useParams } from "react-router-dom"

// import CourseCard from "../components/Catalog/CourseCard"
// import CourseSlider from "../components/Catalog/CourseSlider"
import Footer from "../components/common/Footer"
import Course_Card from '../components/core/Catalog/Course_Card'
import Course_Slider from "../components/core/Catalog/Course_Slider"
import Loading from './../components/common/Loading';

import { getCatalogPageData } from '../services/operations/pageAndComponentData'
import { fetchCourseCategories } from './../services/operations/courseDetailsAPI';
import { categorySlug } from './../utils/categorySlug';




function Catalog() {

    const { catalogName } = useParams()
    const [active, setActive] = useState(1)
    const [catalogPageData, setCatalogPageData] = useState(null)
    const [categoryId, setCategoryId] = useState("")
    const [loading, setLoading] = useState(false);
    const [loadError, setLoadError] = useState('');

    // Fetch All Categories
    useEffect(() => {
        let cancelled = false;
        setCategoryId("");
        setCatalogPageData(null);
        setLoading(true);
        setLoadError("");

        const fetchCategoryId = async () => {
            try {
                const res = await fetchCourseCategories();
                if (cancelled) return;
                const category = res.find(
                    (ct) => categorySlug(ct.name) === catalogName
                );
                if (!category) {
                    setLoadError('We could not find that catalog category.');
                    setLoading(false);
                    return;
                }
                setLoadError('');
                setCategoryId(category._id)
            } catch (error) {
                if (cancelled) return;
                console.log("Could not fetch Categories.", error)
                setLoadError('Catalog categories could not be loaded. Please try again.');
                setLoading(false);
            }
        }
        fetchCategoryId();
        return () => { cancelled = true; };
    }, [catalogName])


    useEffect(() => {
        let cancelled = false;
        const fetchCatalogData = async () => {
            if (categoryId) {
                setLoading(true)
                try {
                    const res = await getCatalogPageData(categoryId)
                    if (cancelled) return;
                    if (!res?.selectedCategory) {
                        setLoadError('There are no published courses in this category yet.');
                        setCatalogPageData(null);
                        return;
                    }
                    setLoadError('');
                    setCatalogPageData(res)
                } catch (error) {
                    if (cancelled) return;
                    console.log(error)
                    setLoadError('Catalog courses could not be loaded. Please try again.');
                } finally {
                    if (!cancelled) setLoading(false)
                }
            }
        }
        fetchCatalogData();
        return () => { cancelled = true; };
    }, [categoryId])

    // console.log('======================================= ', catalogPageData)
    // console.log('categoryId ==================================== ', categoryId)

    if (loadError) {
        return (
            <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
                <p className="text-xl text-richblack-100">{loadError}</p>
                <Link to="/" className="rounded-md bg-yellow-50 px-5 py-2 font-semibold text-richblack-900">Back to Home</Link>
            </div>
        );
    }

    if (loading || !catalogPageData) {
        return (
            <div className="min-h-[calc(100vh-3.5rem)]">
                {/* Hero Section Skeleton */}
                <div className="box-content bg-richblack-800 px-4">
                    <div className="mx-auto flex min-h-[260px] max-w-maxContentTab flex-col justify-center gap-4 lg:max-w-maxContent">
                        <div className="h-4 w-48 bg-richblack-700 rounded animate-pulse"></div>
                        <div className="h-8 w-64 bg-richblack-700 rounded animate-pulse"></div>
                        <div className="h-4 w-full max-w-[870px] bg-richblack-700 rounded animate-pulse"></div>
                    </div>
                </div>
                {/* Content Skeleton */}
                <div className="mx-auto box-content w-full max-w-maxContentTab px-4 py-12 lg:max-w-maxContent">
                    <div className="h-8 w-48 bg-richblack-700 rounded animate-pulse mb-4"></div>
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                        {[1, 2, 3].map((i) => (
                            <div key={i} className="h-[250px] bg-richblack-800 rounded-xl animate-pulse"></div>
                        ))}
                    </div>
                </div>
            </div>
        )
    }



    return (
        <>
            {/* Hero Section */}
            <div className=" box-content bg-richblack-800 px-4">
                <div className="mx-auto flex min-h-[260px] max-w-maxContentTab flex-col justify-center gap-4 lg:max-w-maxContent ">
                    <p className="text-sm text-richblack-300">
                        {`Home / Catalog / `}
                        <span className="text-yellow-25">
                            {catalogPageData?.selectedCategory?.name}
                        </span>
                    </p>
                    <p className="text-3xl text-richblack-5">
                        {catalogPageData?.selectedCategory?.name}
                    </p>
                    <p className="max-w-[870px] text-richblack-200">
                        {catalogPageData?.selectedCategory?.description}
                    </p>
                </div>
            </div>

            {/* Section 1 */}
            <div className=" mx-auto box-content w-full max-w-maxContentTab px-4 py-12 lg:max-w-maxContent">
                <div className="section_heading">Courses to get you started</div>
                <div className="my-4 flex border-b border-b-richblack-600 text-sm">
                    <p
                        className={`px-4 py-2 ${active === 1
                            ? "border-b border-b-yellow-25 text-yellow-25"
                            : "text-richblack-50"
                            } cursor-pointer`}
                        onClick={() => setActive(1)}
                    >
                        Most Populer
                    </p>
                    <p
                        className={`px-4 py-2 ${active === 2
                            ? "border-b border-b-yellow-25 text-yellow-25"
                            : "text-richblack-50"
                            } cursor-pointer`}
                        onClick={() => setActive(2)}
                    >
                        New
                    </p>
                </div>
                <div>
                    <Course_Slider
                        Courses={active === 1
                            ? catalogPageData?.selectedCategory?.courses
                            : catalogPageData?.mostSellingCourses
                        }
                    />
                </div>
            </div>

            {/* Section 2 */}
            <div className=" mx-auto box-content w-full max-w-maxContentTab px-4 py-12 lg:max-w-maxContent">
                <div className="section_heading">
                    Top courses in {catalogPageData?.differentCategory?.name}
                </div>
                <div>
                    <Course_Slider
                        Courses={catalogPageData?.differentCategory?.courses}
                    />
                </div>
            </div>

            {/* Section 3 */}
            <div className=" mx-auto box-content w-full max-w-maxContentTab px-4 py-12 lg:max-w-maxContent">
                <div className="section_heading">Frequently Bought</div>
                <div className="py-8">
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                        {catalogPageData?.mostSellingCourses
                            ?.slice(0, 4)
                            .map((course, i) => (
                                <Course_Card course={course} key={i} Height={"h-[300px]"} />
                            ))}
                    </div>
                </div>
            </div>

            <Footer />
        </>
    )
}

export default Catalog
