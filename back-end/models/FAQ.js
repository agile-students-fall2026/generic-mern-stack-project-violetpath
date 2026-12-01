// mongoose model for FAQ
import mongoose from 'mongoose'
const Schema = mongoose.Schema

const FAQSchema = new Schema({
    question: {
        type: String,
        unique: true,
        required: true,
    },
    answer: {
        type: String,
        required: true,

    },

})
const FAQ = mongoose.model('FAQ', FAQSchema)

export default FAQ