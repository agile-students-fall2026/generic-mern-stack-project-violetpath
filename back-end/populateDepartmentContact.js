import mongoose from 'mongoose'
import dotenv from 'dotenv'
import fs from 'fs'
import DepartmentContact from './models/DepartmentContact.js'
import {connectDB} from './db.js'

dotenv.config({silent:true})

const populateDepartmentContact = async () => {
    try {
        await connectDB()
        const departments = JSON.parse(
            fs.readFileSync(
                new URL('./mock-data/departmentcontacts.json', import.meta.url),
                'utf-8'
            )
        )
        for (const department of departments) {
            const existing = await DepartmentContact.findOne({
                department: department.department,
            
            }).exec()
            if (existing) {
                console.log('Department contact data already exists')
                continue
            }
            await new DepartmentContact({
                department: department.department,
                website: department.website,
                phone: department.phone,
            }).save()

            
        }
        const savedDepartments = await DepartmentContact.find().exec()
        console.log('Department contact data saved successfully')
        console.log(savedDepartments)
    } catch(err) {
        console.error(`failed to save department contact data: ${err.message}`)
        process.exitCode = 1
    } finally {
        await mongoose.connection.close()
    }

}
export default populateDepartmentContact