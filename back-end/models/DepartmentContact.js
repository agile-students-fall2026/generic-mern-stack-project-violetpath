// mongoose model for DepartmentContact
import mongoose from 'mongoose'
const departmentContactSchema = new mongoose.Schema({
    department: {
        type: String,
        required: true,
        unique: true
    },
    website: {
        type:String,
        required: true
    },
    phone: {
        type:String,
        default: ''
    }
})

const DepartmentContact = mongoose.model(
    'DepartmentContact',
    departmentContactSchema
)


export default DepartmentContact