import { useEffect, useRef, useState } from "react"
import { useDispatch, useSelector } from "react-redux"
import { Link, useNavigate } from "react-router-dom"

import useOnClickOutside from "../../../hooks/useOnClickOutside"
import Img from "../../common/Img"
import { logout } from "../../../services/operations/authAPI"
import { fetchCourseCategories } from "../../../services/operations/courseDetailsAPI"
import { categorySlug } from "../../../utils/categorySlug"

import { VscDashboard, VscSignOut } from "react-icons/vsc"
import { AiOutlineCaretDown, AiOutlineHome } from "react-icons/ai"
import { MdOutlineContactPhone } from "react-icons/md"
import { TbMessage2Plus } from "react-icons/tb"
import { PiNotebook } from "react-icons/pi"

export default function MobileProfileDropDown() {
    const { user } = useSelector((state) => state.profile)
    const dispatch = useDispatch()
    const navigate = useNavigate()
    const ref = useRef(null)
    const [open, setOpen] = useState(false)
    const [catalogOpen, setCatalogOpen] = useState(false)
    const [subLinks, setSubLinks] = useState([])
    const [loading, setLoading] = useState(false)

    useOnClickOutside(ref, () => setOpen(false))

    useEffect(() => {
        if (!user) return
        const fetchSublinks = async () => {
            setLoading(true)
            try {
                setSubLinks(await fetchCourseCategories())
            } catch (error) {
                console.log("Could not fetch the category list = ", error)
            } finally {
                setLoading(false)
            }
        }
        fetchSublinks()
    }, [user])

    if (!user) return null

    return (
        <div className="relative sm:hidden" ref={ref}>
            <button
                type="button"
                aria-label="Open profile menu"
                aria-expanded={open}
                onClick={() => setOpen((value) => !value)}
                className="flex items-center gap-x-1"
            >
                <Img
                    src={user.image}
                    alt={`profile-${user.firstName}`}
                    className="aspect-square w-[30px] rounded-full object-cover"
                />
                <AiOutlineCaretDown className="text-sm text-richblack-100" />
            </button>

            {open && (
                <div className="absolute right-0 top-[118%] z-[1000] min-w-[180px] divide-y divide-richblack-700 overflow-hidden rounded-lg border border-richblack-700 bg-richblack-800">
                    <Link to="/dashboard/my-profile" onClick={() => setOpen(false)} className="flex items-center gap-x-2 px-3 py-2.5 text-sm text-richblack-100">
                        <VscDashboard className="text-lg" />Dashboard
                    </Link>
                    <Link to="/" onClick={() => setOpen(false)} className="flex items-center gap-x-2 border-y border-richblack-700 px-3 py-2.5 text-sm text-richblack-100">
                        <AiOutlineHome className="text-lg" />Home
                    </Link>
                    <button type="button" onClick={() => setCatalogOpen((value) => !value)} className="flex w-full items-center gap-x-2 px-3 py-2.5 text-left text-sm text-richblack-100">
                        <PiNotebook className="text-lg" />Catalog
                    </button>
                    {catalogOpen && (
                        <div className="max-h-52 overflow-y-auto bg-richblack-900">
                            {loading ? <p className="px-3 py-2 text-xs text-richblack-300">Loading categories…</p> : subLinks.length ? subLinks.map((category) => (
                                <Link
                                    key={category._id}
                                    to={`/catalog/${categorySlug(category.name)}`}
                                    onClick={() => setOpen(false)}
                                    className="block px-4 py-2 text-sm text-richblack-200 hover:bg-richblack-700"
                                >
                                    {category.name}
                                </Link>
                            )) : <p className="px-3 py-2 text-xs text-richblack-300">No categories available</p>}
                        </div>
                    )}
                    <Link to="/about" onClick={() => setOpen(false)} className="flex items-center gap-x-2 border-y border-richblack-700 px-3 py-2.5 text-sm text-richblack-100">
                        <TbMessage2Plus className="text-lg" />About Us
                    </Link>
                    <Link to="/contact" onClick={() => setOpen(false)} className="flex items-center gap-x-2 px-3 py-2.5 text-sm text-richblack-100">
                        <MdOutlineContactPhone className="text-lg" />Contact Us
                    </Link>
                    <button
                        type="button"
                        onClick={() => {
                            dispatch(logout(navigate))
                            setOpen(false)
                        }}
                        className="flex w-full items-center gap-x-2 px-3 py-2.5 text-left text-sm text-richblack-100"
                    >
                        <VscSignOut className="text-lg" />Logout
                    </button>
                </div>
            )}
        </div>
    )
}
